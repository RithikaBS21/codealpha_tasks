"""
Chatbot orchestration service combining NLP preprocessing, TF-IDF vectorization,
and cosine similarity retrieval with structured fallback and ambiguity handling.
"""

from __future__ import annotations

import time
from typing import Any, Dict, List

from app.services.similarity import CosineSimilarityEngine


FALLBACK_MESSAGE = (
    "I couldn't find a reliable answer to your question in my travel knowledge base. "
    "Try rephrasing your question or selecting one of the suggested travel categories."
)

SUGGESTED_FALLBACK_CATEGORIES: List[str] = [
    "Flights and Airports",
    "Visa and Immigration",
    "Baggage and Luggage",
    "Passport and Travel Documents",
    "Currency and Forex",
]


class TravelChatbotService:
    """High-level chatbot service used by FastAPI chat routes and evaluation scripts."""

    def __init__(self, similarity_engine: CosineSimilarityEngine) -> None:
        self.similarity_engine = similarity_engine

    def answer_question(self, message: str) -> Dict[str, Any]:
        """Process a user query and return the matched FAQ or safe fallback payload."""
        start_time = time.perf_counter()
        evaluation = self.similarity_engine.search(message, top_k=4)
        elapsed_ms = round((time.perf_counter() - start_time) * 1000.0, 2)

        if evaluation.fallback or evaluation.best_match is None:
            score = (
                round(evaluation.best_match.similarity_score, 4)
                if evaluation.best_match is not None
                else 0.0
            )
            related_questions = [
                {
                    "id": item["id"],
                    "question": item["question"],
                    "category": item["category"],
                }
                for item in evaluation.related_faqs[:3]
            ]
            return {
                "faq_id": None,
                "answer": FALLBACK_MESSAGE,
                "matched_question": None,
                "category": None,
                "similarity_score": score,
                "match_level": "low",
                "source_url": None,
                "jurisdiction": None,
                "last_verified": None,
                "verification_status": None,
                "related_questions": related_questions,
                "clarification_options": [],
                "suggested_categories": SUGGESTED_FALLBACK_CATEGORIES,
                "ambiguous": False,
                "fallback": True,
                "processed_query": evaluation.processed_query,
                "response_time_ms": elapsed_ms,
            }

        best_faq = evaluation.best_match.faq
        score = round(evaluation.best_match.similarity_score, 4)
        related_questions = [
            {
                "id": item["id"],
                "question": item["question"],
                "category": item["category"],
            }
            for item in evaluation.related_faqs[:3]
        ]

        clarification_options: List[Dict[str, Any]] = []
        if evaluation.ambiguous:
            clarification_options = [
                {
                    "id": cand.faq["id"],
                    "question": cand.faq["question"],
                    "category": cand.faq["category"],
                    "similarity_score": round(cand.similarity_score, 4),
                }
                for cand in evaluation.top_candidates[:3]
                if cand.similarity_score >= self.similarity_engine.moderate_threshold
            ]

        return {
            "faq_id": best_faq["id"],
            "answer": best_faq["answer"],
            "matched_question": best_faq["question"],
            "category": best_faq["category"],
            "similarity_score": score,
            "match_level": evaluation.match_level,
            "source_url": best_faq.get("source_url"),
            "jurisdiction": best_faq.get("jurisdiction"),
            "last_verified": best_faq.get("last_verified"),
            "verification_status": best_faq.get("verification_status", "pending"),
            "related_questions": related_questions,
            "clarification_options": clarification_options,
            "suggested_categories": [],
            "ambiguous": evaluation.ambiguous,
            "fallback": False,
            "processed_query": evaluation.processed_query,
            "response_time_ms": elapsed_ms,
        }
