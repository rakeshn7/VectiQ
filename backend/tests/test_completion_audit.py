"""Comprehensive audit tests covering emotion transformation, multi-sentence compare,
security guards, numerical invariants, corpus review lookup, and sentiment accuracy."""

from __future__ import annotations

import pathlib

from fastapi.testclient import TestClient
import numpy as np
import pytest

from app.core.config import Settings
from app.core.exceptions import InvalidInputError
from app.main import MAX_REQUEST_BODY_BYTES, create_app
from app.models.emotion_schemas import (
    EmotionCategory,
    EmotionPrediction,
    EmotionProbabilityItem,
    HumanEmotionDistributionItem,
    HumanSentimentLabel,
    ReviewAction,
    SentimentLabel,
    SentimentPrediction,
    SentimentProbabilities,
)
from app.models.schemas import ConceptEnum, Coordinate3D
from app.services.container import ServiceContainer
from app.services.emotion_review_store import EmotionReviewStore


def _make_sentiment(label: SentimentLabel, confidence: float = 0.91) -> SentimentPrediction:
    probs = {
        SentimentLabel.positive: (confidence, 0.06, 1.0 - confidence - 0.06),
        SentimentLabel.neutral: (0.05, confidence, 1.0 - confidence - 0.05),
        SentimentLabel.negative: (0.04, 0.05, confidence),
    }[label]
    return SentimentPrediction(
        predicted_label=label,
        effective_label=label,
        probabilities=SentimentProbabilities(
            positive=max(0.0, probs[0]),
            neutral=max(0.0, probs[1]),
            negative=max(0.0, probs[2]),
        ),
        confidence=confidence,
        margin=0.8,
        is_uncertain=False,
        uncertainty_reason=None,
        model_name="unit-sentiment-model",
    )


def _make_emotion(cat: EmotionCategory, raw_label: str, confidence: float = 0.85) -> EmotionPrediction:
    return EmotionPrediction(
        predicted_emotion=cat,
        raw_top_label=raw_label,
        raw_top_category=cat,
        confidence=confidence,
        margin=0.72,
        is_uncertain=False,
        uncertainty_reason=None,
        probabilities=[
            EmotionProbabilityItem(label=raw_label, category=cat, probability=confidence)
        ],
        taxonomy_note="GoEmotions unit fixture",
        model_name="unit-emotion-model",
    )


def test_review_store_sentiment_accuracy_and_empty_ground_truth(tmp_path: pathlib.Path) -> None:
    db_file = tmp_path / "reviews_sentiment.db"
    store = EmotionReviewStore(db_file)
    store.initialize()

    coords = Coordinate3D(x=0.1, y=-0.2, z=0.3)

    # Create unreviewed + uncertain records only -> confirmed_ground_truth_count must stay 0
    rec_unrev, _, _ = store.create_or_get_record(
        record_id="u_1",
        input_text="Unreviewed record.",
        sentiment=_make_sentiment(SentimentLabel.neutral),
        emotion=_make_emotion(EmotionCategory.neutral, "neutral"),
        coordinates=coords,
    )
    rec_unc, _, _ = store.create_or_get_record(
        record_id="u_2",
        input_text="Ambiguous record.",
        sentiment=_make_sentiment(SentimentLabel.positive),
        emotion=_make_emotion(EmotionCategory.joy, "joy"),
        coordinates=coords,
    )
    store.submit_review(
        record_id=rec_unc,
        action=ReviewAction.flag_uncertain,
        rationale="Too ambiguous",
    )

    empty_summary = store.compute_evaluation_summary()
    assert empty_summary.total_records == 2
    assert empty_summary.confirmed_ground_truth_count == 0
    assert empty_summary.sentiment_evaluated_count == 0
    assert empty_summary.sentiment_accuracy is None

    # Confirm 1 matching sentiment (positive -> positive)
    rec_match, _, _ = store.create_or_get_record(
        record_id="g_1",
        input_text="Fantastic news for the launch.",
        sentiment=_make_sentiment(SentimentLabel.positive),
        emotion=_make_emotion(EmotionCategory.joy, "joy"),
        coordinates=coords,
    )
    store.submit_review(
        record_id=rec_match,
        action=ReviewAction.confirm,
        human_emotion_distribution=[
            HumanEmotionDistributionItem(emotion=EmotionCategory.joy, percentage=100.0)
        ],
        human_sentiment_label=HumanSentimentLabel.positive,
    )

    # Correct 1 mismatching sentiment (model positive, human negative)
    rec_miss, _, _ = store.create_or_get_record(
        record_id="g_2",
        input_text="Great, another outage right before demo.",
        sentiment=_make_sentiment(SentimentLabel.positive),
        emotion=_make_emotion(EmotionCategory.joy, "joy"),
        coordinates=coords,
    )
    store.submit_review(
        record_id=rec_miss,
        action=ReviewAction.correct,
        human_emotion_distribution=[
            HumanEmotionDistributionItem(emotion=EmotionCategory.anger, percentage=100.0)
        ],
        human_sentiment_label=HumanSentimentLabel.negative,
    )

    # Correct 1 mixed sentiment record -> must be excluded from sentiment_evaluated_count
    rec_mixed, _, _ = store.create_or_get_record(
        record_id="g_3",
        input_text="Glad the fix worked, frustrated it happened.",
        sentiment=_make_sentiment(SentimentLabel.neutral),
        emotion=_make_emotion(EmotionCategory.other, "realization"),
        coordinates=coords,
    )
    store.submit_review(
        record_id=rec_mixed,
        action=ReviewAction.correct,
        human_emotion_distribution=[
            HumanEmotionDistributionItem(emotion=EmotionCategory.joy, percentage=50.0),
            HumanEmotionDistributionItem(emotion=EmotionCategory.anger, percentage=50.0),
        ],
        human_sentiment_label=HumanSentimentLabel.mixed,
    )

    pop_summary = store.compute_evaluation_summary()
    assert pop_summary.confirmed_ground_truth_count == 3
    assert pop_summary.sentiment_evaluated_count == 2
    assert pop_summary.sentiment_accuracy == pytest.approx(0.5, abs=1e-6)
    # Original immutable prediction on g_2 must stay positive/joy
    stored_miss = store.get_review(rec_miss)
    assert stored_miss.original_sentiment.predicted_label == SentimentLabel.positive
    assert stored_miss.original_emotion.predicted_emotion == EmotionCategory.joy
    assert stored_miss.review.human_sentiment_label == HumanSentimentLabel.negative


@pytest.fixture(scope="module")
def real_ml_client(tmp_path_factory: pytest.TempPathFactory) -> tuple[TestClient, ServiceContainer]:
    tmp_dir = tmp_path_factory.mktemp("vectiq_audit")
    settings = Settings(emotion_reviews_db_path_override=str(tmp_dir / "audit_reviews.db"))
    container = ServiceContainer(settings)
    container.initialize()
    app = create_app(settings=settings, container=container, initialize_on_startup=False)
    with TestClient(app) as client:
        yield client, container


def test_security_headers_payload_limit_and_validation_safety(
    real_ml_client: tuple[TestClient, ServiceContainer],
) -> None:
    client, _ = real_ml_client
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.headers.get("x-content-type-options") == "nosniff"
    assert health.headers.get("x-frame-options") == "DENY"
    assert health.headers.get("referrer-policy") == "strict-origin-when-cross-origin"

    # Oversized body check (> MAX_REQUEST_BODY_BYTES)
    oversized = "x" * (MAX_REQUEST_BODY_BYTES + 256)
    resp_413 = client.post(
        "/api/v1/compare",
        content=oversized,
        headers={"Content-Type": "application/json"},
    )
    assert resp_413.status_code == 413
    assert resp_413.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"

    # Malformed non-UTF-8 bytes in request body must not crash validation handler
    resp_bin = client.post(
        "/api/v1/emotions/analyze",
        content=b"\xff\xfe\xfd",
        headers={"Content-Type": "application/json"},
    )
    assert resp_bin.status_code in (400, 422)
    assert "error" in resp_bin.json()


def test_numerical_guards_for_steering_and_semantic_map(
    real_ml_client: tuple[TestClient, ServiceContainer],
) -> None:
    _, container = real_ml_client

    # Steering zero-norm and NaN guards
    zero_vec = np.zeros(384, dtype=np.float32)
    with pytest.raises(InvalidInputError):
        container.steering_service.steer_embedding(zero_vec, ConceptEnum.positive_sentiment, 0.5)

    nan_vec = np.ones(384, dtype=np.float32)
    nan_vec[0] = np.nan
    with pytest.raises(InvalidInputError):
        container.steering_service.steer_embedding(nan_vec, ConceptEnum.formal_tone, 0.25)

    # SemanticMapService wrong dimension & non-finite guards
    with pytest.raises((InvalidInputError, ValueError)):
        container.semantic_map_service.transform_batch(np.ones((2, 128), dtype=np.float32))

    with pytest.raises((InvalidInputError, ValueError)):
        container.semantic_map_service.transform_batch(nan_vec.reshape(1, 384))


def test_corpus_review_lookup_fallback_and_unknown_rejection(
    real_ml_client: tuple[TestClient, ServiceContainer],
) -> None:
    client, _ = real_ml_client

    corp_resp = client.get("/api/v1/emotions/reviews/corp_001")
    assert corp_resp.status_code == 200
    data = corp_resp.json()
    assert data["record_id"] == "corp_001"
    assert data["review"]["review_status"] == "unreviewed"
    assert len(data["original_emotion"]["probabilities"]) > 0

    missing_resp = client.get("/api/v1/emotions/reviews/does_not_exist_9999")
    assert missing_resp.status_code == 422


def test_emotion_transform_endpoint_real_ml_verification(
    real_ml_client: tuple[TestClient, ServiceContainer],
) -> None:
    client, _ = real_ml_client

    # 1. Core transformation: neutral sentence -> excited
    resp_exc = client.post(
        "/api/v1/emotions/transform",
        json={"text": "I have to attend the meeting tomorrow.", "target_emotion": "excited"},
    )
    assert resp_exc.status_code == 200
    exc = resp_exc.json()
    assert exc["verification_status"] == "verified"
    assert exc["target_emotion"] == "excited"
    assert exc["target_emotion_achieved"] is True
    assert exc["engine_mode"] == "local_clause_rewriter_ml_verified"
    assert exc["preservation"]["negation_preserved"] is True
    assert exc["preservation"]["unsupported_entities_added"] == []
    assert exc["preservation"]["semantic_similarity_384d"] >= 0.60

    # 2. Alias normalization ("sad" -> "sadness", "angry" -> "anger") & negation retention
    resp_sad = client.post(
        "/api/v1/emotions/transform",
        json={
            "text": "I do not want to attend the meeting tomorrow.",
            "target_emotion": "sad",
        },
    )
    assert resp_sad.status_code == 200
    sad = resp_sad.json()
    assert sad["target_emotion"] == "sadness"
    assert sad["preservation"]["negation_preserved"] is True
    assert sad["verification_status"] in ("verified", "flagged")

    resp_angry = client.post(
        "/api/v1/emotions/transform",
        json={"text": "I have to attend the meeting tomorrow.", "target_emotion": "angry"},
    )
    assert resp_angry.status_code == 200
    assert resp_angry.json()["target_emotion"] == "anger"
    assert resp_angry.json()["verification_status"] == "verified"

    # 3. Grief-to-positive dissonance must be flagged (never falsely verified)
    resp_grief = client.post(
        "/api/v1/emotions/transform",
        json={"text": "My dog died peacefully.", "target_emotion": "excited"},
    )
    assert resp_grief.status_code == 200
    assert resp_grief.json()["verification_status"] == "flagged"
    assert resp_grief.json()["is_uncertain"] is True

    # 4. Gibberish / non-prosaic input must be rejected
    resp_gib = client.post(
        "/api/v1/emotions/transform",
        json={"text": "!!! ??? 123", "target_emotion": "excited"},
    )
    assert resp_gib.status_code == 200
    assert resp_gib.json()["verification_status"] == "rejected"
    assert resp_gib.json()["preservation"]["meaning_preserved"] is False

    # 5. Blank text returns 422 validation error
    resp_blank = client.post(
        "/api/v1/emotions/transform",
        json={"text": "   ", "target_emotion": "excited"},
    )
    assert resp_blank.status_code == 422


def test_multi_sentence_compare_endpoint_real_ml(
    real_ml_client: tuple[TestClient, ServiceContainer],
) -> None:
    client, _ = real_ml_client

    # Identical sentences -> cosine=1.0, euclidean=0.0, relationship='identical'
    resp_same = client.post(
        "/api/v1/compare",
        json={
            "texts": [
                "The engineering team shipped the update ahead of schedule.",
                "The engineering team shipped the update ahead of schedule.",
            ],
            "top_k_neighbors": 3,
        },
    )
    assert resp_same.status_code == 200
    same = resp_same.json()
    assert len(same["items"]) == 2
    assert len(same["pairwise"]) == 1
    assert same["pairwise"][0]["cosine_similarity"] == pytest.approx(1.0, abs=1e-6)
    assert same["pairwise"][0]["euclidean_distance_384d"] == pytest.approx(0.0, abs=1e-6)
    assert same["pairwise"][0]["relationship_label"] == "identical"

    # 3-sentence semantic ordering: paraphrase similarity > unrelated similarity
    resp_tri = client.post(
        "/api/v1/compare",
        json={
            "texts": [
                "The engineering team shipped the software update ahead of schedule.",
                "Our developers released the application build earlier than planned.",
                "Fresh basil and tomatoes simmered slowly in the ceramic saucepan.",
            ],
            "top_k_neighbors": 5,
        },
    )
    assert resp_tri.status_code == 200
    tri = resp_tri.json()
    assert len(tri["items"]) == 3
    assert len(tri["pairwise"]) == 3
    assert len(tri["cosine_matrix"]) == 3
    pair_01 = next(p for p in tri["pairwise"] if p["index_a"] == 0 and p["index_b"] == 1)
    pair_02 = next(p for p in tri["pairwise"] if p["index_a"] == 0 and p["index_b"] == 2)
    assert pair_01["cosine_similarity"] > pair_02["cosine_similarity"]

    # < 2 sentences returns 422
    resp_one = client.post("/api/v1/compare", json={"texts": ["Only one sentence."]})
    assert resp_one.status_code == 422
