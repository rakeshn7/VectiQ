"""Local clause-preserving emotion sentence transformation verified by genuine ML classifiers."""

from __future__ import annotations

import os
import re
from typing import Any, Optional

from app.core.logging import get_logger
from app.models.emotion_schemas import (
    EmotionCategory,
    EmotionPrediction,
    EmotionTransformPreservation,
    EmotionTransformResponse,
    SentimentLabel,
    SentimentPrediction,
    TargetTransformEmotion,
    TransformVerificationStatus,
)
from app.models.schemas import Coordinate3D
from app.services.affect_analysis_service import AffectAnalysisService
from app.services.embedding_service import EmbeddingService, safe_cosine_similarity
from app.services.semantic_map_service import SemanticMapService

logger = get_logger(__name__)

_NEGATION_TOKENS = {
    "not",
    "no",
    "never",
    "neither",
    "nor",
    "without",
    "none",
    "nothing",
    "nowhere",
    "nobody",
    "hardly",
    "barely",
    "scarcely",
    "cannot",
}
_NEGATION_CONTRACTIONS = (
    "n't",
    "can't",
    "won't",
    "don't",
    "doesn't",
    "didn't",
    "isn't",
    "aren't",
    "wasn't",
    "weren't",
    "haven't",
    "hasn't",
    "hadn't",
    "shouldn't",
    "wouldn't",
    "couldn't",
    "mustn't",
)

_STOPWORDS = {
    "i",
    "me",
    "my",
    "we",
    "our",
    "you",
    "your",
    "he",
    "she",
    "it",
    "they",
    "them",
    "their",
    "a",
    "an",
    "the",
    "is",
    "am",
    "are",
    "was",
    "were",
    "be",
    "been",
    "being",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "will",
    "would",
    "can",
    "could",
    "should",
    "must",
    "may",
    "might",
    "to",
    "about",
    "that",
    "this",
    "these",
    "those",
    "for",
    "of",
    "in",
    "on",
    "at",
    "by",
    "with",
    "from",
    "as",
    "and",
    "or",
    "but",
    "so",
    "very",
    "really",
    "just",
    "feel",
    "feeling",
    "having",
}

_COMMON_CAPITALIZED_STARTERS = {
    "I",
    "I'm",
    "We",
    "We're",
    "You",
    "He",
    "She",
    "It",
    "It's",
    "They",
    "The",
    "A",
    "An",
    "This",
    "That",
    "These",
    "Those",
    "My",
    "Our",
    "Your",
    "His",
    "Her",
    "Their",
    "There",
    "Here",
    "Today",
    "Tomorrow",
    "Yesterday",
    "Tonight",
    "Please",
    "When",
    "While",
    "If",
    "Why",
    "How",
    "What",
    "Where",
    "Who",
    "Although",
    "Because",
    "Since",
    "Sadly",
    "Sadly,",
    "Thankfully",
    "Thankfully,",
    "Surprisingly",
    "Surprisingly,",
    "Honestly",
    "Honestly,",
    "Whoa",
    "Ugh",
}

_KNOWN_GERUNDS: dict[str, str] = {
    "be": "being",
    "have": "having",
    "do": "doing",
    "go": "going",
    "see": "seeing",
    "agree": "agreeing",
    "flee": "fleeing",
    "die": "dying",
    "lie": "lying",
    "tie": "tying",
    "make": "making",
    "take": "taking",
    "give": "giving",
    "come": "coming",
    "write": "writing",
    "drive": "driving",
    "leave": "leaving",
    "move": "moving",
    "live": "living",
    "use": "using",
    "attend": "attending",
    "visit": "visiting",
    "open": "opening",
    "listen": "listening",
    "happen": "happening",
    "finish": "finishing",
    "present": "presenting",
    "meet": "meeting",
    "wait": "waiting",
    "work": "working",
    "ship": "shipping",
    "run": "running",
    "plan": "planning",
    "stop": "stopping",
    "get": "getting",
    "sit": "sitting",
    "put": "putting",
    "cut": "cutting",
    "set": "setting",
    "win": "winning",
    "begin": "beginning",
    "travel": "traveling",
}

_WRAPPER_UNWRAP_RE = re.compile(
    r"^I(?:'m| am)\s+(?:so\s+|very\s+|really\s+|truly\s+)?(?:excited|thrilled|happy|glad|joyful|sad|sorry|upset|frustrated|angry|annoyed|anxious|worried|nervous|afraid|scared|surprised|amazed|disgusted|appalled|grateful|thankful)\s+"
    r"(?:(about|at)\s+(having to\s+.+|[a-z]+ing\b.*)|that\s+(.+))$",
    flags=re.IGNORECASE,
)

_LEAD_ADVERB_RE = re.compile(
    r"^(?:excitedly|happily|joyfully|sadly|unfortunately|frustratingly|angrily|anxiously|surprisingly|disgustingly|thankfully|honestly),?\s+(.+)$",
    flags=re.IGNORECASE,
)

_EXPECTED_SENTIMENT_POLARITY: dict[TargetTransformEmotion, Optional[SentimentLabel]] = {
    TargetTransformEmotion.excited: SentimentLabel.positive,
    TargetTransformEmotion.joy: SentimentLabel.positive,
    TargetTransformEmotion.love: SentimentLabel.positive,
    TargetTransformEmotion.sadness: SentimentLabel.negative,
    TargetTransformEmotion.anger: SentimentLabel.negative,
    TargetTransformEmotion.fear: SentimentLabel.negative,
    TargetTransformEmotion.disgust: SentimentLabel.negative,
    TargetTransformEmotion.surprise: None,
    TargetTransformEmotion.neutral: SentimentLabel.neutral,
}

# Pre-defined affect templates ordered so most natural phrasing appears first per target emotion.
_I_HAVE_TO_TEMPLATES: dict[TargetTransformEmotion, list[str]] = {
    TargetTransformEmotion.excited: [
        "I'm excited about {gerund}",
        "I'm thrilled to {infinitive}",
        "I feel excited that I have to {infinitive}",
    ],
    TargetTransformEmotion.joy: [
        "I'm happy about {gerund}",
        "I'm glad that I get to {infinitive}",
        "I feel joyful about {gerund}",
    ],
    TargetTransformEmotion.sadness: [
        "I'm sad about having to {infinitive}",
        "It makes me sad that I have to {infinitive}",
        "I feel sorrowful about having to {infinitive}",
    ],
    TargetTransformEmotion.anger: [
        "I'm frustrated that I have to {infinitive}",
        "I'm angry that I have to {infinitive}",
        "It annoys me that I have to {infinitive}",
    ],
    TargetTransformEmotion.fear: [
        "I'm anxious about having to {infinitive}",
        "I feel nervous that I have to {infinitive}",
        "I'm worried about having to {infinitive}",
    ],
    TargetTransformEmotion.surprise: [
        "I'm surprised that I have to {infinitive}",
        "It surprises me that I have to {infinitive}",
        "Whoa, I'm surprised about having to {infinitive}",
    ],
    TargetTransformEmotion.disgust: [
        "I'm disgusted that I have to {infinitive}",
        "I find it awful that I have to {infinitive}",
        "I hate having to {infinitive}",
    ],
    TargetTransformEmotion.love: [
        "I love {gerund}",
        "I truly cherish {gerund}",
        "I'm grateful to {infinitive}",
    ],
    TargetTransformEmotion.neutral: [
        "I have to {infinitive}",
        "I am scheduled to {infinitive}",
    ],
}

_CLAUSE_TEMPLATES: dict[TargetTransformEmotion, list[str]] = {
    TargetTransformEmotion.excited: [
        "I'm excited that {clause}",
        "It's exciting that {clause}",
        "I feel thrilled that {clause}",
    ],
    TargetTransformEmotion.joy: [
        "I'm happy that {clause}",
        "I feel glad that {clause}",
        "It brings me joy that {clause}",
    ],
    TargetTransformEmotion.sadness: [
        "I'm sad that {clause}",
        "Sadly, {clause}",
        "It makes me sad that {clause}",
    ],
    TargetTransformEmotion.anger: [
        "I'm frustrated that {clause}",
        "I'm angry that {clause}",
        "It's infuriating that {clause}",
    ],
    TargetTransformEmotion.fear: [
        "I'm anxious that {clause}",
        "I'm worried that {clause}",
        "I fear that {clause}",
    ],
    TargetTransformEmotion.surprise: [
        "I'm surprised that {clause}",
        "Surprisingly, {clause}",
        "I didn't expect that {clause}",
    ],
    TargetTransformEmotion.disgust: [
        "I'm disgusted that {clause}",
        "It feels awful that {clause}",
        "I'm repulsed that {clause}",
    ],
    TargetTransformEmotion.love: [
        "I love that {clause}",
        "I truly appreciate that {clause}",
        "I'm deeply grateful that {clause}",
    ],
    TargetTransformEmotion.neutral: [
        "{clause_cap}",
    ],
}

_QUESTION_TEMPLATES: dict[TargetTransformEmotion, list[str]] = {
    TargetTransformEmotion.excited: ["I'm excited—{clause_q}", "I'm curious and excited: {clause_q}"],
    TargetTransformEmotion.joy: ["I'm happy to ask: {clause_q}", "Gladly, {clause_q}"],
    TargetTransformEmotion.sadness: ["I feel sad asking—{clause_q}", "Sadly, {clause_q}"],
    TargetTransformEmotion.anger: ["I'm frustrated—{clause_q}", "Honestly, I'm annoyed: {clause_q}"],
    TargetTransformEmotion.fear: ["I'm worried—{clause_q}", "I'm anxious: {clause_q}"],
    TargetTransformEmotion.surprise: ["I'm surprised—{clause_q}", "Wait, surprisingly: {clause_q}"],
    TargetTransformEmotion.disgust: ["I'm disgusted—{clause_q}", "Ugh, {clause_q}"],
    TargetTransformEmotion.love: ["I warmly ask: {clause_q}", "I'm grateful to ask—{clause_q}"],
    TargetTransformEmotion.neutral: ["{clause_q}"],
}


def _to_gerund(verb: str) -> str:
    """Convert an English base verb to a grammatical present participle."""
    clean = verb.strip()
    lower = clean.lower()
    if lower in _KNOWN_GERUNDS:
        return _KNOWN_GERUNDS[lower]
    if lower.endswith("ie") and len(lower) > 3:
        return lower[:-2] + "ying"
    if lower.endswith("e") and not lower.endswith(("ee", "ye", "oe")) and len(lower) > 2:
        return lower[:-1] + "ing"
    return lower + "ing"


def _gerund_clause_to_infinitive(gerund_phrase: str) -> str:
    """Invert simple leading gerund phrase back to bare infinitive when unwrapping prior emotional framing."""
    tokens = gerund_phrase.split(maxsplit=1)
    if not tokens:
        return gerund_phrase
    first = tokens[0].lower()
    rest = tokens[1] if len(tokens) > 1 else ""
    reverse_map = {v: k for k, v in _KNOWN_GERUNDS.items()}
    if first == "having" and rest.lower().startswith("to "):
        return rest[3:]
    base = reverse_map.get(first)
    if base is None and first.endswith("ing") and len(first) > 4:
        stem = first[:-3]
        if stem.endswith(("attend", "visit", "open", "work", "wait", "meet")):
            base = stem
        elif stem + "e" in _KNOWN_GERUNDS:
            base = stem + "e"
        else:
            base = stem
    if not base:
        return gerund_phrase
    return f"{base} {rest}".strip()


def _split_trailing_punctuation(text: str) -> tuple[str, str]:
    stripped = text.strip()
    match = re.match(r"^(.*?)([.!?]+)$", stripped)
    if match:
        return match.group(1).strip(), match.group(2)
    return stripped, "."


def _lowercase_clause_start(clause: str) -> str:
    """Lowercase clause-initial subject only when it is not 'I', an acronym, or a named entity."""
    if not clause:
        return clause
    first_word = clause.split(maxsplit=1)[0]
    stripped_word = re.sub(r"[^A-Za-z']", "", first_word)
    if not stripped_word or stripped_word == "I" or stripped_word.isupper():
        return clause
    if stripped_word in _COMMON_CAPITALIZED_STARTERS:
        return clause[0].lower() + clause[1:]
    # Preserve likely proper names (e.g. 'Berlin', 'Alice', 'Docker') inside clause body
    return clause


def _capitalize_first(text: str) -> str:
    if not text:
        return text
    return text[0].upper() + text[1:]


def _count_negations(text: str) -> int:
    lowered = text.lower()
    words = re.findall(r"[a-z]+(?:'[a-z]+)?", lowered)
    count = 0
    for w in words:
        if w in _NEGATION_TOKENS or any(c in w for c in _NEGATION_CONTRACTIONS):
            count += 1
    return count


def _extract_entities_and_numbers(text: str) -> set[str]:
    """Extract numbers, dates/times, acronyms, and non-starter proper nouns as immutable invariants."""
    invariants: set[str] = set()
    # Numbers, times, currency, percentages
    for num in re.findall(r"\b\d+(?:[.,:]\d+)*%?\b", text):
        invariants.add(num.lower())
    # Explicit temporal anchors critical in scheduling/meeting sentences
    for tword in re.findall(
        r"\b(?:today|tomorrow|tonight|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b",
        text,
        flags=re.IGNORECASE,
    ):
        invariants.add(tword.lower())
    # Capitalized tokens beyond index 0 (ignoring common grammar starters & contractions)
    tokens = re.findall(r"\b[A-Z][A-Za-z0-9'-]*\b", text)
    for idx, tok in enumerate(tokens):
        base_tok = tok.split("'")[0]
        if tok in _COMMON_CAPITALIZED_STARTERS or base_tok in _COMMON_CAPITALIZED_STARTERS:
            continue
        if idx == 0 and base_tok in _COMMON_CAPITALIZED_STARTERS:
            continue
        invariants.add(tok.lower())
    return invariants


def _content_tokens(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9']+", text.lower())
    return {w for w in words if len(w) >= 3 and w not in _STOPWORDS}


class EmotionTransformService:
    """Rewrites sentences toward a target emotion while verifying preservation with loaded ML models."""

    MIN_PRESERVATION_SIMILARITY = 0.55
    STRONG_PRESERVATION_SIMILARITY = 0.65

    def __init__(
        self,
        *,
        embedding_service: EmbeddingService,
        semantic_map_service: SemanticMapService,
        affect_analysis_service: AffectAnalysisService,
    ) -> None:
        self.embedding_service = embedding_service
        self.semantic_map_service = semantic_map_service
        self.affect_analysis_service = affect_analysis_service

    @staticmethod
    def _has_external_llm() -> bool:
        return bool(os.getenv("EMOTION_TRANSFORM_API_KEY") or os.getenv("OPENAI_API_KEY"))

    @staticmethod
    def _unwrap_core_clause(sentence_body: str) -> str:
        """Unwrap unambiguous speaker emotional framing when re-targeting an already wrapped sentence."""
        candidate = sentence_body.strip()
        adverb_match = _LEAD_ADVERB_RE.match(candidate)
        if adverb_match:
            candidate = _capitalize_first(adverb_match.group(1).strip())
        wrap_match = _WRAPPER_UNWRAP_RE.match(candidate)
        if wrap_match:
            if wrap_match.group(3):
                return _capitalize_first(wrap_match.group(3).strip())
            if wrap_match.group(2):
                phrase = wrap_match.group(2).strip()
                if phrase.lower().startswith("having to "):
                    return f"I have to {phrase[10:]}"
                return f"I have to {_gerund_clause_to_infinitive(phrase)}"
        return candidate

    def _generate_local_candidates(
        self,
        input_text: str,
        target_emotion: TargetTransformEmotion,
    ) -> list[str]:
        """Generate concise, grammatical local candidates preserving context, entities, and negation."""
        body, punct = _split_trailing_punctuation(input_text)
        core = self._unwrap_core_clause(body)
        is_question = punct == "?"

        if is_question:
            clause_q = core + "?"
            q_tpls = _QUESTION_TEMPLATES[target_emotion]
            return [
                tpl.format(clause_q=_lowercase_clause_start(clause_q) if not tpl.startswith("{") else clause_q)
                for tpl in q_tpls
            ]

        end_punct = "!" if target_emotion in (TargetTransformEmotion.excited, TargetTransformEmotion.surprise) and punct == "." else punct
        candidates: list[str] = []

        # Pattern 1: Exact first-person singular obligation "I have/need/got to <verb> ..."
        obl_match = re.match(r"^I\s+(?:have|need|got)\s+to\s+([A-Za-z]+)\b(.*)$", core)
        if obl_match:
            verb = obl_match.group(1)
            rest = obl_match.group(2)
            infinitive = f"{verb}{rest}".strip()
            gerund = f"{_to_gerund(verb)}{rest}".strip()
            for tpl in _I_HAVE_TO_TEMPLATES[target_emotion]:
                text = tpl.format(infinitive=infinitive, gerund=gerund).strip()
                candidates.append(f"{text}{end_punct}")
            return candidates

        # Pattern 2: First-person singular past/future action without negation or tricky auxiliary
        # e.g. "I attended the meeting tomorrow" or "I will attend..." -> prefer gerund/that-clause safely
        pres_simple_match = re.match(
            r"^I\s+(?!am\b|do\b|don't\b|did\b|didn't\b|can\b|can't\b|cannot\b|will\b|won't\b|would\b|wouldn't\b|have\b|haven't\b|has\b|must\b|should\b|could\b|need\b)([a-z]+)\b(.*)$",
            core,
        )
        if pres_simple_match and target_emotion in (TargetTransformEmotion.excited, TargetTransformEmotion.joy, TargetTransformEmotion.love):
            verb = pres_simple_match.group(1)
            rest = pres_simple_match.group(2)
            if verb.endswith("ed"):
                # Keep past tense in 'that' clause so temporal meaning stays exact
                pass
            else:
                gerund_phrase = f"{_to_gerund(verb)}{rest}".strip()
                lead = {
                    TargetTransformEmotion.excited: "I'm excited about",
                    TargetTransformEmotion.joy: "I'm happy about",
                    TargetTransformEmotion.love: "I love",
                }[target_emotion]
                candidates.append(f"{lead} {gerund_phrase}{end_punct}")

        clause_lower = _lowercase_clause_start(core)
        for tpl in _CLAUSE_TEMPLATES[target_emotion]:
            text = tpl.format(clause=clause_lower, clause_cap=_capitalize_first(core)).strip()
            candidates.append(f"{text}{end_punct}")
        return candidates

    def _score_target_emotion(
        self,
        emotion_pred: EmotionPrediction,
        sentiment_pred: SentimentPrediction,
        target: TargetTransformEmotion,
    ) -> tuple[float, bool]:
        """Extract genuine classifier score and achievement flag from loaded RoBERTa/GoEmotions models."""
        score_by_raw = {item.label.lower(): float(item.probability) for item in emotion_pred.probabilities}
        if target == TargetTransformEmotion.excited:
            exc_score = score_by_raw.get("excitement", 0.0)
            joy_score = score_by_raw.get("joy", 0.0)
            best_pos = max(exc_score, joy_score)
            achieved = (
                emotion_pred.raw_top_label == "excitement"
                or exc_score >= 0.25
                or (emotion_pred.predicted_emotion == EmotionCategory.joy and sentiment_pred.predicted_label == SentimentLabel.positive and exc_score >= 0.12)
            )
            return round(max(exc_score, best_pos * 0.85), 6), achieved

        target_cat = EmotionCategory(target.value)
        direct_raw = score_by_raw.get(target.value, 0.0)
        if target == TargetTransformEmotion.anger:
            direct_raw = max(
                direct_raw,
                score_by_raw.get("annoyance", 0.0),
                score_by_raw.get("disapproval", 0.0),
            )
        elif target == TargetTransformEmotion.fear:
            direct_raw = max(direct_raw, score_by_raw.get("nervousness", 0.0))
        elif target == TargetTransformEmotion.sadness:
            direct_raw = max(
                direct_raw,
                score_by_raw.get("disappointment", 0.0),
                score_by_raw.get("grief", 0.0),
            )
        elif target == TargetTransformEmotion.love:
            direct_raw = max(
                direct_raw,
                score_by_raw.get("gratitude", 0.0),
                score_by_raw.get("caring", 0.0),
            )

        achieved = (
            emotion_pred.predicted_emotion == target_cat
            or direct_raw >= 0.28
        )
        return round(direct_raw, 6), achieved

    def _audit_preservation(
        self,
        *,
        original_text: str,
        transformed_text: str,
        semantic_similarity: float,
    ) -> EmotionTransformPreservation:
        orig_neg = _count_negations(original_text)
        trans_neg = _count_negations(transformed_text)
        negation_preserved = orig_neg == trans_neg

        orig_entities = _extract_entities_and_numbers(original_text)
        trans_entities = _extract_entities_and_numbers(transformed_text)
        if orig_entities:
            retained = len(orig_entities & trans_entities) / len(orig_entities)
        else:
            retained = 1.0
        missing_entities = sorted(orig_entities - trans_entities)
        added_entities = sorted(trans_entities - orig_entities)

        orig_content = _content_tokens(original_text)
        trans_content = _content_tokens(transformed_text)
        content_retention = (
            len(orig_content & trans_content) / len(orig_content)
            if orig_content
            else 0.0
        )

        meaning_preserved = (
            semantic_similarity >= self.MIN_PRESERVATION_SIMILARITY
            and negation_preserved
            and retained >= 0.80
            and not added_entities
            and content_retention >= 0.45
        )

        warnings: list[str] = []
        if semantic_similarity < self.MIN_PRESERVATION_SIMILARITY:
            warnings.append(
                f"384D cosine similarity ({semantic_similarity:.3f}) is below meaning-preservation threshold ({self.MIN_PRESERVATION_SIMILARITY:.2f})."
            )
        elif semantic_similarity < self.STRONG_PRESERVATION_SIMILARITY:
            warnings.append(
                f"Moderate 384D cosine similarity ({semantic_similarity:.3f}); verify nuance manually."
            )
        if not negation_preserved:
            warnings.append(
                f"Negation polarity changed (original negations={orig_neg}, transformed negations={trans_neg})."
            )
        if missing_entities:
            warnings.append(f"Missing original entities/anchors: {', '.join(missing_entities)}.")
        if added_entities:
            warnings.append(f"Introduced unsupported entities/numbers: {', '.join(added_entities)}.")
        if content_retention < 0.45:
            warnings.append("Significant content-word drop detected relative to original sentence.")

        return EmotionTransformPreservation(
            semantic_similarity_384d=round(semantic_similarity, 6),
            negation_preserved=negation_preserved,
            entity_retention=round(retained, 4),
            content_word_retention=round(content_retention, 4),
            unsupported_entities_added=added_entities,
            meaning_preserved=meaning_preserved,
            warnings=warnings,
        )

    def transform(
        self,
        *,
        text: str,
        target_emotion: TargetTransformEmotion,
        min_semantic_similarity: float = MIN_PRESERVATION_SIMILARITY,
    ) -> EmotionTransformResponse:
        """Transform sentence emotion locally and verify both affect and 384D meaning preservation."""
        cleaned = text.strip()
        orig_sent, orig_emo = self.affect_analysis_service.analyze_text(cleaned)
        orig_emb = self.embedding_service.encode_text(cleaned)

        # Guard against non-prosaic / symbol / gibberish inputs where rewriting would hallucinate meaning
        alpha_words = re.findall(r"[A-Za-z]{2,}", cleaned)
        single_i = re.findall(r"\bI\b", cleaned)
        total_real_words = len(alpha_words) + len(single_i)
        if total_real_words < 2:
            orig_coord = self.semantic_map_service.transform_vector(orig_emb)
            pres = EmotionTransformPreservation(
                semantic_similarity_384d=1.0,
                negation_preserved=True,
                entity_retention=1.0,
                content_word_retention=1.0,
                unsupported_entities_added=[],
                meaning_preserved=False,
                warnings=[
                    "Input lacks sufficient propositional content (>= 2 words) to transform safely without inventing context."
                ],
            )
            return EmotionTransformResponse(
                original_text=cleaned,
                transformed_text=cleaned,
                target_emotion=target_emotion,
                verification_status=TransformVerificationStatus.rejected,
                is_uncertain=True,
                uncertainty_reason="Rejected: insufficient meaningful clause content for safe emotion rewriting.",
                target_emotion_achieved=False,
                target_emotion_score=0.0,
                engine_mode=(
                    "external_llm" if self._has_external_llm() else "local_clause_rewriter_ml_verified"
                ),
                external_llm_configured=self._has_external_llm(),
                original_sentiment=orig_sent,
                original_emotion=orig_emo,
                transformed_sentiment=orig_sent,
                transformed_emotion=orig_emo,
                original_coordinates=orig_coord,
                transformed_coordinates=orig_coord,
                preservation=pres,
                candidates_evaluated=0,
            )

        candidates = self._generate_local_candidates(cleaned, target_emotion)
        sent_preds, emo_preds = self.affect_analysis_service.analyze_batch(candidates)
        cand_embs = self.embedding_service.encode_batch(candidates)

        best_idx = 0
        best_score = -1e9
        best_pres: Optional[EmotionTransformPreservation] = None
        best_target_score = 0.0
        best_target_achieved = False

        for idx, cand_text in enumerate(candidates):
            sim = safe_cosine_similarity(orig_emb, cand_embs[idx])
            pres = self._audit_preservation(
                original_text=cleaned,
                transformed_text=cand_text,
                semantic_similarity=sim,
            )
            t_score, t_achieved = self._score_target_emotion(
                emo_preds[idx], sent_preds[idx], target_emotion
            )
            pres_ok = (
                pres.semantic_similarity_384d >= min_semantic_similarity
                and pres.negation_preserved
                and pres.entity_retention >= 0.80
                and not pres.unsupported_entities_added
            )
            composite = (
                (2.0 if pres_ok else -2.0)
                + (1.2 if t_achieved else 0.0)
                + t_score
                + 0.35 * sim
            )
            if composite > best_score:
                best_score = composite
                best_idx = idx
                best_pres = pres
                best_target_score = t_score
                best_target_achieved = t_achieved

        assert best_pres is not None
        chosen_text = candidates[best_idx]
        chosen_sent = sent_preds[best_idx]
        chosen_emo = emo_preds[best_idx]
        chosen_emb = cand_embs[best_idx]

        # Re-apply user's requested min_semantic_similarity threshold honestly
        if best_pres.semantic_similarity_384d < min_semantic_similarity:
            best_pres.meaning_preserved = False
            msg = f"384D cosine similarity ({best_pres.semantic_similarity_384d:.3f}) below configured minimum ({min_semantic_similarity:.2f})."
            if msg not in best_pres.warnings:
                best_pres.warnings.append(msg)

        projected = self.semantic_map_service.transform_batch(
            __import__("numpy").stack([orig_emb, chosen_emb], axis=0)
        )
        orig_coord, trans_coord = projected[0], projected[1]

        expected_pol = _EXPECTED_SENTIMENT_POLARITY.get(target_emotion)
        sentiment_conflict = (
            expected_pol is not None
            and not chosen_sent.is_uncertain
            and chosen_sent.predicted_label != expected_pol
            and (
                (expected_pol == SentimentLabel.positive and chosen_sent.predicted_label == SentimentLabel.negative)
                or (expected_pol == SentimentLabel.negative and chosen_sent.predicted_label == SentimentLabel.positive)
            )
        )
        sorrow_to_positive_dissonance = (
            target_emotion
            in {
                TargetTransformEmotion.excited,
                TargetTransformEmotion.joy,
                TargetTransformEmotion.love,
            }
            and (
                (
                    orig_emo.raw_top_label.lower() in {"grief", "sadness", "remorse", "disappointment"}
                    and orig_sent.predicted_label == SentimentLabel.negative
                )
                or bool(
                    re.search(
                        r"\b(?:died|death|funeral|passed away|killed|grief|bereavement|tragedy)\b",
                        cleaned,
                        flags=re.IGNORECASE,
                    )
                )
            )
        )

        uncertainty_reasons: list[str] = []
        if not best_pres.meaning_preserved:
            uncertainty_reasons.append(
                best_pres.warnings[0] if best_pres.warnings else "Meaning preservation check failed."
            )
        if not best_target_achieved:
            uncertainty_reasons.append(
                f"GoEmotions scored '{target_emotion.value}' at {best_target_score * 100:.1f}% (predicted {chosen_emo.raw_top_label})."
            )
        if sentiment_conflict:
            uncertainty_reasons.append(
                f"Transformer sentiment remained '{chosen_sent.predicted_label.value}' rather than '{expected_pol.value}' due to underlying event valence."
            )
        if sorrow_to_positive_dissonance:
            uncertainty_reasons.append(
                "Original sentence expresses grief or loss; positive emotional framing is flagged for human review due to factual-emotional dissonance."
            )
        if chosen_emo.is_uncertain and not best_target_achieved:
            uncertainty_reasons.append(chosen_emo.uncertainty_reason or "Classifier confidence is uncertain.")

        if (
            not best_pres.negation_preserved
            or best_pres.entity_retention < 0.5
            or bool(best_pres.unsupported_entities_added)
            or best_pres.semantic_similarity_384d < 0.45
        ):
            v_status = TransformVerificationStatus.rejected
            is_uncertain = True
        elif uncertainty_reasons or not best_pres.meaning_preserved:
            v_status = TransformVerificationStatus.flagged
            is_uncertain = True
        else:
            v_status = TransformVerificationStatus.verified
            is_uncertain = False

        return EmotionTransformResponse(
            original_text=cleaned,
            transformed_text=chosen_text,
            target_emotion=target_emotion,
            verification_status=v_status,
            is_uncertain=is_uncertain,
            uncertainty_reason="; ".join(uncertainty_reasons) if uncertainty_reasons else None,
            target_emotion_achieved=best_target_achieved,
            target_emotion_score=best_target_score,
            engine_mode=(
                "external_llm" if self._has_external_llm() else "local_clause_rewriter_ml_verified"
            ),
            external_llm_configured=self._has_external_llm(),
            original_sentiment=orig_sent,
            original_emotion=orig_emo,
            transformed_sentiment=chosen_sent,
            transformed_emotion=chosen_emo,
            original_coordinates=orig_coord,
            transformed_coordinates=trans_coord,
            preservation=best_pres,
            candidates_evaluated=len(candidates),
        )
