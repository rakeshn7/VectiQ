"""Multi-sentence 384D similarity and UMAP comparison API route."""

import math

from fastapi import APIRouter, Depends
import numpy as np

from app.api.dependencies import get_ready_container
from app.core.exceptions import EngineNotReadyError
from app.models.schemas import (
    ComparedSentenceSummary,
    ErrorResponse,
    PairwiseComparisonDetail,
    SentenceCompareRequest,
    SentenceCompareResponse,
)
from app.services.container import ServiceContainer
from app.services.embedding_service import safe_cosine_similarity

router = APIRouter(tags=["Comparison Lab"])


def _classify_similarity(cos_sim: float, same_text: bool) -> str:
    if same_text or cos_sim >= 0.9999:
        return "identical"
    if cos_sim >= 0.72:
        return "highly_similar"
    if cos_sim >= 0.42:
        return "moderately_related"
    if cos_sim >= 0.18:
        return "loosely_related"
    return "unrelated_or_divergent"


@router.post(
    "/compare",
    response_model=SentenceCompareResponse,
    responses={
        400: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
    summary="Compare Multiple Sentences in 384D & UMAP Space",
    description="Encode 2–6 sentences via all-MiniLM-L6-v2, compute pairwise 384D cosine/Euclidean distances, project onto frozen UMAP, and analyze sentiment & emotion.",
)
def compare_sentences(
    payload: SentenceCompareRequest,
    container: ServiceContainer = Depends(get_ready_container),
) -> SentenceCompareResponse:
    """Compare multiple input sentences geometrically and affectively."""
    corpus_embs = container.semantic_map_service.corpus_embeddings
    corpus_coords = container.semantic_map_service.corpus_coords_3d
    if corpus_embs is None or corpus_coords is None:
        raise EngineNotReadyError("Corpus embeddings or UMAP coordinates are not initialized.")

    texts = payload.texts
    embeddings = container.embedding_service.encode_batch(texts)
    coords = container.semantic_map_service.transform_batch(embeddings)

    if container.affect_is_ready:
        sent_preds, emo_preds = container.affect_analysis_service.analyze_batch(texts)
    else:
        sent_preds, emo_preds = [], []

    items: list[ComparedSentenceSummary] = []
    neighbor_id_sets: list[set[str]] = []

    for idx, text in enumerate(texts):
        vec = embeddings[idx]
        norm_val = round(float(np.linalg.norm(vec.astype(np.float64))), 6)
        concept_scores = {
            c: round(float(v), 6)
            for c, v in container.steering_service.compute_all_concept_scores(vec).items()
        }
        nns = container.similarity_service.find_nearest_neighbors(
            query_embedding=vec,
            records=container.dataset_service.records,
            corpus_embeddings=corpus_embs,
            corpus_coords_3d=corpus_coords,
            top_k=payload.top_k_neighbors,
            exclude_text=text,
        )
        neighbor_id_sets.append({nn.id for nn in nns})

        if idx < len(sent_preds) and idx < len(emo_preds):
            s_lbl = (
                "uncertain"
                if sent_preds[idx].is_uncertain
                else sent_preds[idx].predicted_label.value
            )
            s_conf = float(sent_preds[idx].confidence)
            s_unc = bool(sent_preds[idx].is_uncertain)
            e_lbl = emo_preds[idx].predicted_emotion.value
            e_raw = emo_preds[idx].raw_top_label
            e_conf = float(emo_preds[idx].confidence)
            e_unc = bool(emo_preds[idx].is_uncertain)
        else:
            s_lbl, s_conf, s_unc = "neutral", 0.0, True
            e_lbl, e_raw, e_conf, e_unc = "uncertain", "unavailable", 0.0, True

        items.append(
            ComparedSentenceSummary(
                index=idx,
                text=text,
                coordinates=coords[idx],
                embedding_norm=norm_val,
                concept_scores=concept_scores,
                sentiment_label=s_lbl,
                sentiment_confidence=round(s_conf, 6),
                sentiment_is_uncertain=s_unc,
                emotion_label=e_lbl,
                emotion_raw_label=e_raw,
                emotion_confidence=round(e_conf, 6),
                emotion_is_uncertain=e_unc,
                nearest_neighbors=nns,
                embedding=vec.tolist() if payload.include_embeddings else None,
            )
        )

    n = len(texts)
    matrix: list[list[float]] = [[1.0 if i == j else 0.0 for j in range(n)] for i in range(n)]
    pairwise: list[PairwiseComparisonDetail] = []

    for i in range(n):
        for j in range(i + 1, n):
            same_text = texts[i].strip().casefold() == texts[j].strip().casefold()
            if same_text:
                cos_sim = 1.0
                cos_dist = 0.0
                euclid = 0.0
                angle_deg = 0.0
                umap_dist = 0.0
            else:
                cos_sim = safe_cosine_similarity(embeddings[i], embeddings[j])
                cos_dist = max(0.0, 1.0 - cos_sim)
                euclid = float(np.linalg.norm((embeddings[i] - embeddings[j]).astype(np.float64)))
                angle_deg = float(math.degrees(math.acos(max(-1.0, min(1.0, cos_sim)))))
                ca, cb = coords[i], coords[j]
                umap_dist = float(math.dist((ca.x, ca.y, ca.z), (cb.x, cb.y, cb.z)))

            cos_round = round(cos_sim, 6)
            matrix[i][j] = cos_round
            matrix[j][i] = cos_round

            shared = sorted(neighbor_id_sets[i] & neighbor_id_sets[j])
            pairwise.append(
                PairwiseComparisonDetail(
                    index_a=i,
                    index_b=j,
                    cosine_similarity=cos_round,
                    cosine_distance=round(cos_dist, 6),
                    euclidean_distance_384d=round(euclid, 6),
                    angle_degrees=round(angle_deg, 2),
                    umap_distance_3d=round(umap_dist, 6),
                    relationship_label=_classify_similarity(cos_sim, same_text),
                    shared_neighbor_ids=shared,
                    shared_neighbor_count=len(shared),
                )
            )

    return SentenceCompareResponse(items=items, pairwise=pairwise, cosine_matrix=matrix)
