"""
Cosine Similarity retrieval and threshold evaluation engine for TravelMate AI.

Mathematical basis:
    Cosine Similarity(A, B) = (A · B) / (||A|| * ||B||)
Since Scikit-learn's TfidfVectorizer produces L2-normalized sparse row vectors
(||A|| = ||B|| = 1 for non-zero vectors), cosine similarity reduces to an
efficient sparse dot product. Zero-vector queries safely return 0.0.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List

from sklearn.metrics.pairwise import cosine_similarity

from app.services.preprocessing import preprocess_tokens
from app.services.vectorizer import FAQVectorIndex


@dataclass(frozen=True)
class RankedFAQCandidate:
    """Deduplicated FAQ match candidate with its highest formulation score."""

    faq: Dict[str, Any]
    similarity_score: float
    matched_formulation: str


@dataclass(frozen=True)
class SimilarityEvaluation:
    """Result of similarity ranking, deduplication, threshold, and ambiguity checks."""

    best_match: RankedFAQCandidate | None
    top_candidates: List[RankedFAQCandidate]
    related_faqs: List[Dict[str, Any]]
    match_level: str  # "high" | "moderate" | "low"
    fallback: bool
    ambiguous: bool
    processed_query: str


class CosineSimilarityEngine:
    """Ranks deduplicated FAQ candidates and classifies match confidence tiers."""

    def __init__(
        self,
        vector_index: FAQVectorIndex,
        high_threshold: float = 0.65,
        moderate_threshold: float = 0.35,
        ambiguity_margin: float = 0.05,
    ) -> None:
        self.vector_index = vector_index
        self.high_threshold = high_threshold
        self.moderate_threshold = moderate_threshold
        self.ambiguity_margin = ambiguity_margin

    def search(self, query: str, top_k: int = 4) -> SimilarityEvaluation:
        """Compute cosine similarity against all indexed formulations and deduplicate by FAQ ID."""
        query_vector, processed_query, snapshot = self.vector_index.transform_query(query)

        if query_vector is None or snapshot is None or snapshot.matrix.shape[0] == 0:
            return SimilarityEvaluation(
                best_match=None,
                top_candidates=[],
                related_faqs=[],
                match_level="low",
                fallback=True,
                ambiguous=False,
                processed_query=processed_query,
            )

        # Compute cosine similarity vector of shape (1, num_formulations)
        scores = cosine_similarity(query_vector, snapshot.matrix).ravel()

        # Dampen L2-normalized scores on multi-word queries that are mostly OOV
        query_tokens = preprocess_tokens(query)
        if len(query_tokens) >= 3 and snapshot.vectorizer.vocabulary_:
            in_vocab = sum(1 for tok in query_tokens if tok in snapshot.vectorizer.vocabulary_)
            coverage = in_vocab / len(query_tokens)
            if coverage < 0.5:
                scores = scores * (coverage / 0.5)

        # Deduplicate across alternative formulations belonging to the same FAQ ID
        best_per_faq: Dict[str, RankedFAQCandidate] = {}
        for idx, raw_score in enumerate(scores):
            score = float(raw_score)
            if score <= 0.0:
                continue
            formulation = snapshot.formulations[idx]
            faq_id = formulation.faq_id
            existing = best_per_faq.get(faq_id)
            if existing is None or score > existing.similarity_score:
                best_per_faq[faq_id] = RankedFAQCandidate(
                    faq=snapshot.faq_by_id[faq_id],
                    similarity_score=score,
                    matched_formulation=formulation.formulation_text,
                )

        if not best_per_faq:
            return SimilarityEvaluation(
                best_match=None,
                top_candidates=[],
                related_faqs=[],
                match_level="low",
                fallback=True,
                ambiguous=False,
                processed_query=processed_query,
            )

        ranked = sorted(
            best_per_faq.values(),
            key=lambda item: item.similarity_score,
            reverse=True,
        )
        top_candidates = ranked[:top_k]
        best = top_candidates[0]
        top_score = best.similarity_score

        if top_score >= self.high_threshold:
            match_level = "high"
            fallback = False
        elif top_score >= self.moderate_threshold:
            match_level = "moderate"
            fallback = False
        else:
            match_level = "low"
            fallback = True

        # Detect ambiguity when multiple distinct FAQs score closely in the moderate band
        ambiguous = False
        if not fallback and len(top_candidates) >= 2:
            second = top_candidates[1]
            if (
                match_level == "moderate"
                and (top_score - second.similarity_score) <= self.ambiguity_margin
            ):
                ambiguous = True

        # Build up to 3 related FAQ suggestions (preferring non-primary ranked matches,
        # supplemented by explicit related_faq_ids from the matched FAQ when helpful)
        related_faqs: List[Dict[str, Any]] = []
        seen_ids = {best.faq["id"]}

        for candidate in top_candidates[1:]:
            if len(related_faqs) >= 3:
                break
            if candidate.similarity_score >= max(0.18, self.moderate_threshold * 0.5):
                cid = candidate.faq["id"]
                if cid not in seen_ids:
                    related_faqs.append(candidate.faq)
                    seen_ids.add(cid)

        if not fallback and len(related_faqs) < 3:
            for rel_id in best.faq.get("related_faq_ids") or []:
                if len(related_faqs) >= 3:
                    break
                if rel_id not in seen_ids and rel_id in snapshot.faq_by_id:
                    related_faqs.append(snapshot.faq_by_id[rel_id])
                    seen_ids.add(rel_id)

        return SimilarityEvaluation(
            best_match=best,
            top_candidates=top_candidates,
            related_faqs=related_faqs[:3],
            match_level=match_level,
            fallback=fallback,
            ambiguous=ambiguous,
            processed_query=processed_query,
        )
