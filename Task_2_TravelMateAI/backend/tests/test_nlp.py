"""Automated Pytest suite for NLP preprocessing, TF-IDF vectorization, and Cosine Similarity."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.services.chatbot import TravelChatbotService
from app.services.preprocessing import preprocess_text, preprocess_tokens
from app.services.similarity import CosineSimilarityEngine
from app.services.vectorizer import FAQVectorIndex


FAQ_PATH = Path(__file__).resolve().parent.parent / "data" / "faqs.json"


@pytest.fixture(scope="module")
def sample_faqs():
    return json.loads(FAQ_PATH.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def nlp_engine(sample_faqs):
    index = FAQVectorIndex()
    index.build_index(sample_faqs)
    engine = CosineSimilarityEngine(index, high_threshold=0.65, moderate_threshold=0.35)
    chatbot = TravelChatbotService(engine)
    return index, engine, chatbot


def test_preprocessing_normalization_and_lemmatization():
    processed = preprocess_text("What documents do I need for travelling internationally?")
    assert "document" in processed
    assert "travel" in processed
    assert "internationally" in processed


def test_preprocessing_preserves_negations():
    tokens_not = preprocess_tokens("Do I not need a passport for domestic flights?")
    tokens_without = preprocess_tokens("Can I travel without a transit visa?")
    tokens_cannot = preprocess_tokens("I can't find my luggage")
    assert "not" in tokens_not
    assert "without" in tokens_without
    assert "not" in tokens_cannot or "cannot" in tokens_cannot


def test_preprocessing_expands_abbreviations_and_synonyms():
    tokens = preprocess_tokens("Can I carry my luggage abroad with an e-visa?")
    assert "baggage" in tokens
    assert "international" in tokens
    assert "evisa" in tokens


def test_tfidf_index_stats_and_empty_oov_handling(nlp_engine):
    index, engine, _ = nlp_engine
    stats = index.index_stats
    assert stats["faq_count"] >= 200
    assert stats["formulation_count"] > stats["faq_count"]
    assert stats["vocabulary_size"] > 500

    empty_eval = engine.search("   ")
    assert empty_eval.fallback is True
    assert empty_eval.best_match is None

    stopword_only = engine.search("the and is of for")
    assert stopword_only.fallback is True

    oov_eval = engine.search("zxqwkjhgfdsa mnbvcxzasdf")
    assert oov_eval.fallback is True
    assert oov_eval.best_match is None


def test_exact_and_alternative_question_matching(nlp_engine):
    _, _, chatbot = nlp_engine

    res_exact = chatbot.answer_question("What is a transit visa?")
    assert res_exact["fallback"] is False
    assert res_exact["faq_id"] == "FAQ027"
    assert res_exact["similarity_score"] >= 0.99
    assert res_exact["match_level"] == "high"

    # Alternative formulation match
    res_alt = chatbot.answer_question("When do travellers need an airport transit visa?")
    assert res_alt["fallback"] is False
    assert res_alt["faq_id"] == "FAQ027"
    assert res_alt["similarity_score"] >= 0.85


def test_deduplication_across_alternative_formulations(nlp_engine):
    _, engine, _ = nlp_engine
    evaluation = engine.search("What is a transit visa?", top_k=4)
    ids = [c.faq["id"] for c in evaluation.top_candidates]
    assert len(ids) == len(set(ids)), "Alternative formulations must be deduplicated by FAQ ID"


def test_unrelated_questions_rejected(nlp_engine):
    _, _, chatbot = nlp_engine
    unrelated = [
        "How to implement quicksort in Python?",
        "What is the integral of cosine squared x?",
        "Who won the Premier League football championship?",
    ]
    for query in unrelated:
        res = chatbot.answer_question(query)
        assert res["fallback"] is True
        assert res["match_level"] == "low"
        assert res["matched_question"] is None


def test_index_rebuild_reflects_new_faq():
    index = FAQVectorIndex()
    index.build_index(
        [
            {
                "id": "FAQ001",
                "category": "Flights and Airports",
                "question": "How early should I reach the airport?",
                "alternative_questions": [],
                "answer": "Arrive 2 to 3 hours early.",
                "keywords": ["airport"],
                "source_url": None,
                "jurisdiction": "General",
                "last_verified": None,
                "verification_status": "pending",
                "related_faq_ids": [],
            }
        ]
    )
    bot = TravelChatbotService(CosineSimilarityEngine(index))
    before = bot.answer_question("What is a submarine excursion fee?")
    assert before["fallback"] is True

    # Rebuild with an added FAQ
    index.build_index(
        [
            {
                "id": "FAQ001",
                "category": "Flights and Airports",
                "question": "How early should I reach the airport?",
                "alternative_questions": [],
                "answer": "Arrive 2 to 3 hours early.",
                "keywords": ["airport"],
                "source_url": None,
                "jurisdiction": "General",
                "last_verified": None,
                "verification_status": "pending",
                "related_faq_ids": [],
            },
            {
                "id": "FAQ999",
                "category": "Travel Preparation",
                "question": "What is a submarine excursion fee?",
                "alternative_questions": [],
                "answer": "A submarine tour excursion fee covers the underwater vessel ticket.",
                "keywords": ["submarine"],
                "source_url": None,
                "jurisdiction": "General",
                "last_verified": None,
                "verification_status": "pending",
                "related_faq_ids": [],
            },
        ]
    )
    after = bot.answer_question("What is a submarine excursion fee?")
    assert after["fallback"] is False
    assert after["faq_id"] == "FAQ999"
