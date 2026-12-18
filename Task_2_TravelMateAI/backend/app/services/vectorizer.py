"""
TF-IDF Vectorization service for TravelMate AI.

How TF-IDF supports FAQ question matching:
- Term Frequency (TF) measures how frequently a normalized token or bigram appears
  in a specific FAQ formulation (using sublinear scaling `1 + log(tf)`).
- Inverse Document Frequency (IDF) down-weights words that appear across many FAQs
  (like "travel" or "flight") and boosts distinctive domain terms (like "transit",
  "passport", "forex", "digiyatra", or "schengen").
- The fitted vectorizer and FAQ sparse matrix are cached in memory and atomically
  rebuilt whenever FAQs are added, edited, deleted, or imported.
"""

from __future__ import annotations

import threading
from dataclasses import dataclass
from typing import Any, Dict, List, Sequence

from scipy.sparse import csr_matrix
from sklearn.feature_extraction.text import TfidfVectorizer

from app.services.preprocessing import preprocess_text


@dataclass(frozen=True)
class IndexedFormulation:
    """Maps a single row in the TF-IDF matrix back to its parent FAQ."""

    faq_id: str
    formulation_text: str
    is_primary: bool


@dataclass(frozen=True)
class VectorIndexSnapshot:
    """Immutable snapshot of the fitted TF-IDF index for safe concurrent reads."""

    vectorizer: TfidfVectorizer
    matrix: csr_matrix
    formulations: List[IndexedFormulation]
    faq_by_id: Dict[str, Dict[str, Any]]
    processed_corpus: List[str]


class FAQVectorIndex:
    """Thread-safe, in-memory TF-IDF index over FAQ questions and alternative formulations."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._snapshot: VectorIndexSnapshot | None = None

    def build_index(self, faqs: Sequence[Dict[str, Any]]) -> int:
        """Fit a fresh TfidfVectorizer and cache FAQ sparse vectors atomically."""
        formulations: List[IndexedFormulation] = []
        processed_corpus: List[str] = []
        faq_by_id: Dict[str, Dict[str, Any]] = {}

        for faq in faqs:
            faq_id = str(faq["id"])
            faq_by_id[faq_id] = dict(faq)

            primary_q = str(faq.get("question", "")).strip()
            if primary_q:
                processed = preprocess_text(primary_q)
                if processed:
                    formulations.append(
                        IndexedFormulation(
                            faq_id=faq_id,
                            formulation_text=primary_q,
                            is_primary=True,
                        )
                    )
                    processed_corpus.append(processed)

            for alt_q in faq.get("alternative_questions") or []:
                alt_text = str(alt_q).strip()
                if not alt_text:
                    continue
                processed_alt = preprocess_text(alt_text)
                if processed_alt:
                    formulations.append(
                        IndexedFormulation(
                            faq_id=faq_id,
                            formulation_text=alt_text,
                            is_primary=False,
                        )
                    )
                    processed_corpus.append(processed_alt)

        if not processed_corpus:
            vectorizer = TfidfVectorizer(
                ngram_range=(1, 2),
                lowercase=False,
                token_pattern=r"(?u)\b\w+\b",
                sublinear_tf=True,
                norm="l2",
            )
            empty_matrix = csr_matrix((0, 0), dtype=float)
            snapshot = VectorIndexSnapshot(
                vectorizer=vectorizer,
                matrix=empty_matrix,
                formulations=[],
                faq_by_id=faq_by_id,
                processed_corpus=[],
            )
        else:
            vectorizer = TfidfVectorizer(
                ngram_range=(1, 2),
                lowercase=False,
                token_pattern=r"(?u)\b\w+\b",
                sublinear_tf=True,
                norm="l2",
                min_df=1,
            )
            matrix = vectorizer.fit_transform(processed_corpus)
            snapshot = VectorIndexSnapshot(
                vectorizer=vectorizer,
                matrix=matrix,
                formulations=formulations,
                faq_by_id=faq_by_id,
                processed_corpus=processed_corpus,
            )

        with self._lock:
            self._snapshot = snapshot

        return len(faq_by_id)

    def get_snapshot(self) -> VectorIndexSnapshot | None:
        """Return the current immutable TF-IDF index snapshot."""
        with self._lock:
            return self._snapshot

    def transform_query(self, raw_query: str) -> tuple[csr_matrix | None, str, VectorIndexSnapshot | None]:
        """Preprocess and transform a user query using the already-fitted vectorizer."""
        snapshot = self.get_snapshot()
        processed = preprocess_text(raw_query)
        if snapshot is None or snapshot.matrix.shape[0] == 0 or not processed:
            return None, processed, snapshot

        query_vector = snapshot.vectorizer.transform([processed])
        if query_vector.nnz == 0:
            # Query contains only out-of-vocabulary tokens (zero vector)
            return None, processed, snapshot

        return query_vector, processed, snapshot

    @property
    def index_stats(self) -> Dict[str, int]:
        """Return counts of indexed FAQs, formulations, and vocabulary terms."""
        snapshot = self.get_snapshot()
        if snapshot is None or snapshot.matrix.shape[0] == 0:
            return {"faq_count": 0, "formulation_count": 0, "vocabulary_size": 0}
        return {
            "faq_count": len(snapshot.faq_by_id),
            "formulation_count": len(snapshot.formulations),
            "vocabulary_size": len(snapshot.vectorizer.vocabulary_),
        }
