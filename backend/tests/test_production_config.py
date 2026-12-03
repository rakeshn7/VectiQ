"""Production configuration, CORS, and persistent volume tests for Railway deployment."""

from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.services.container import ServiceContainer
from tests.conftest import (
    DeterministicFakeEmbeddingModel,
    FakeEmotionBackend,
    FakeSentimentBackend,
)


def _wire_fake_models(container: ServiceContainer) -> None:
    container.embedding_service._model = DeterministicFakeEmbeddingModel()
    container.affect_analysis_service.sentiment_backend = FakeSentimentBackend()
    container.affect_analysis_service.emotion_backend = FakeEmotionBackend()


def test_production_cors_excludes_localhost_and_honors_env_lists(
    test_settings: Settings,
) -> None:
    """In production, localhost defaults are excluded and CORS_ORIGINS / FRONTEND_URL are normalized."""
    bare_prod = Settings(
        data_dir=test_settings.data_dir,
        artifacts_dir=test_settings.artifacts_dir,
        environment="production",
        frontend_url="",
        cors_origins_raw="",
    )
    assert bare_prod.is_production is True
    assert bare_prod.cors_origins == []

    configured_prod = Settings(
        data_dir=test_settings.data_dir,
        artifacts_dir=test_settings.artifacts_dir,
        environment="production",
        frontend_url="https://vectiq-web.up.railway.app/, *",
        cors_origins_raw='["https://custom.vectiq.app/", "https://vectiq-web.up.railway.app"]',
    )
    assert configured_prod.cors_origins == [
        "https://vectiq-web.up.railway.app",
        "https://custom.vectiq.app",
    ]
    assert "http://localhost:5173" not in configured_prod.cors_origins
    assert "http://127.0.0.1:5173" not in configured_prod.cors_origins

    prod_app = create_app(settings=configured_prod, initialize_on_startup=False)
    with TestClient(prod_app) as prod_client:
        allowed_res = prod_client.options(
            "/api/v1/health",
            headers={
                "Origin": "https://vectiq-web.up.railway.app",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert allowed_res.status_code == 200
        assert (
            allowed_res.headers.get("access-control-allow-origin")
            == "https://vectiq-web.up.railway.app"
        )

        rejected_local = prod_client.options(
            "/api/v1/health",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert rejected_local.headers.get("access-control-allow-origin") is None


def test_volume_artifact_persistence_across_restarts_and_db_override(
    tmp_path: Path,
) -> None:
    """Verify fitted UMAP artifacts and SQLite reviews DB persist on separate volume paths."""
    backend_dir = Path(__file__).resolve().parent.parent
    volume_root = tmp_path / "data"
    artifacts_dir = volume_root / "artifacts"
    db_path = volume_root / "db" / "emotion_reviews.db"

    vol_settings = Settings(
        data_dir=backend_dir / "data",
        artifacts_dir=artifacts_dir,
        environment="production",
        frontend_url="https://vectiq-web.up.railway.app",
        emotion_reviews_db_path_override=str(db_path),
    )

    first_container = ServiceContainer(vol_settings)
    _wire_fake_models(first_container)
    first_container.initialize(save_artifacts=True)

    assert (artifacts_dir / "manifest.json").exists()
    assert (artifacts_dir / "corpus_embeddings.npy").exists()
    assert (artifacts_dir / "corpus_coords_3d.npy").exists()
    assert (artifacts_dir / "umap_model.joblib").exists()
    assert (artifacts_dir / "corpus_affect_cache_v1.json").exists()
    assert db_path.exists()

    second_container = ServiceContainer(vol_settings)
    _wire_fake_models(second_container)
    with patch.object(
        second_container.semantic_map_service,
        "fit_and_save",
        side_effect=AssertionError("UMAP must reuse persisted artifacts on restart"),
    ):
        second_container.initialize(save_artifacts=True)

    assert second_container.is_ready is True
    assert second_container.affect_is_ready is True

    # Verify graceful regeneration if manifest JSON is corrupted
    (artifacts_dir / "manifest.json").write_text("{corrupt-json", encoding="utf-8")
    repaired_container = ServiceContainer(vol_settings)
    _wire_fake_models(repaired_container)
    repaired_container.initialize(save_artifacts=True)
    assert repaired_container.is_ready is True
    assert not (artifacts_dir / "manifest.json.tmp").exists()


def test_low_memory_mode_unloads_affect_backends_sequentially(
    tmp_path: Path,
) -> None:
    """In low_memory_mode, sentiment and emotion backends never stay concurrently resident."""
    from app.services.affect_analysis_service import AffectAnalysisService

    backend_dir = Path(__file__).resolve().parent.parent
    low_mem_settings = Settings(
        data_dir=backend_dir / "data",
        artifacts_dir=tmp_path / "artifacts",
        environment="production",
        low_memory_mode=True,
    )
    container = ServiceContainer(low_mem_settings)
    container.embedding_service._model = DeterministicFakeEmbeddingModel()

    concurrent_peak = 0

    class TrackingSentimentBackend(FakeSentimentBackend):
        def __init__(self, peer_getter) -> None:
            self.is_loaded = False
            self.is_verified = False
            self._peer_getter = peer_getter

        def load(self) -> None:
            nonlocal concurrent_peak
            self.is_loaded = True
            self.is_verified = True
            active = int(self.is_loaded) + int(self._peer_getter().is_loaded)
            concurrent_peak = max(concurrent_peak, active)

        def unload(self) -> None:
            self.is_loaded = False

    class TrackingEmotionBackend(FakeEmotionBackend):
        def __init__(self, peer_getter) -> None:
            self.is_loaded = False
            self.is_verified = False
            self._peer_getter = peer_getter

        def load(self) -> None:
            nonlocal concurrent_peak
            self.is_loaded = True
            self.is_verified = True
            active = int(self.is_loaded) + int(self._peer_getter().is_loaded)
            concurrent_peak = max(concurrent_peak, active)

        def unload(self) -> None:
            self.is_loaded = False

    emo_ref: list[TrackingEmotionBackend] = []
    sent_backend = TrackingSentimentBackend(lambda: emo_ref[0])
    emo_backend = TrackingEmotionBackend(lambda: sent_backend)
    emo_ref.append(emo_backend)

    container.affect_analysis_service = AffectAnalysisService(
        artifacts_dir=low_mem_settings.artifacts_dir,
        sentiment_model_name=low_mem_settings.sentiment_model_name,
        emotion_model_name=low_mem_settings.emotion_model_name,
        low_memory_mode=True,
        sentiment_backend=sent_backend,
        emotion_backend=emo_backend,
    )

    container.initialize(save_artifacts=True)
    assert concurrent_peak == 1
    assert sent_backend.is_loaded is False
    assert emo_backend.is_loaded is False
    assert container.affect_is_ready is True

    s_pred, e_pred = container.affect_analysis_service.analyze_text("I am very happy today")
    assert s_pred.predicted_label.value == "positive"
    assert e_pred.predicted_emotion.value == "joy"
    assert concurrent_peak == 1
    assert sent_backend.is_loaded is False
    assert emo_backend.is_loaded is False


def test_backend_railway_dockerfile_and_env_example() -> None:
    """Validate backend Railway config, Dockerfile, .dockerignore, and safe .env.example."""
    import json

    backend_dir = Path(__file__).resolve().parent.parent

    railway_cfg = json.loads((backend_dir / "railway.json").read_text(encoding="utf-8"))
    assert railway_cfg["build"]["builder"] == "DOCKERFILE"
    assert railway_cfg["deploy"]["healthcheckPath"] == "/api/v1/health"
    assert "0.0.0.0" in railway_cfg["deploy"]["startCommand"]
    assert "${PORT:-8000}" in railway_cfg["deploy"]["startCommand"]

    dockerfile = (backend_dir / "Dockerfile").read_text(encoding="utf-8")
    assert "ENVIRONMENT=production" in dockerfile
    assert "HF_HOME=/tmp/huggingface" in dockerfile
    assert "0.0.0.0" in dockerfile
    assert "${PORT:-8000}" in dockerfile

    dockerignore = (backend_dir / ".dockerignore").read_text(encoding="utf-8")
    assert ".env" in dockerignore
    assert "artifacts/*" in dockerignore

    env_example = (backend_dir / ".env.example").read_text(encoding="utf-8")
    for required_var in (
        "ENVIRONMENT=",
        "FRONTEND_URL=",
        "CORS_ORIGINS=",
        "ARTIFACTS_DIR=",
        "EMOTION_REVIEWS_DB_PATH=",
        "HF_HOME=",
        "LOW_MEMORY_MODE=",
    ):
        assert required_var in env_example


