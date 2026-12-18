"""Chatbot query and user feedback endpoints with Privacy Mode enforcement."""

from __future__ import annotations

import logging
import re

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db_from_app
from app.models.entities import (
    FAQModel,
    FeedbackModel,
    QueryAnalyticsModel,
    UnansweredQuestionModel,
)
from app.schemas.chat import (
    ChatRequest,
    ChatResponse,
    FeedbackRequest,
    FeedbackResponse,
)
from app.services.chatbot import SUGGESTED_FALLBACK_CATEGORIES

router = APIRouter(prefix="/api", tags=["Chatbot & Feedback"])
logger = logging.getLogger("travelmate.chat")

ASCII_WORD_RE = re.compile(r"[A-Za-z0-9]")


def _is_unsupported_non_english_script(text: str) -> bool:
    """Detect queries containing letters exclusively outside basic Latin script."""
    has_alpha = any(ch.isalpha() for ch in text)
    has_ascii_alnum = bool(ASCII_WORD_RE.search(text))
    return has_alpha and not has_ascii_alnum


@router.post("/chat", response_model=ChatResponse, summary="Ask TravelMate AI a question")
def chat_query(
    payload: ChatRequest,
    request: Request,
    db: Session = Depends(get_db_from_app),
):
    """Run NLP preprocessing, TF-IDF transformation, and cosine similarity FAQ retrieval."""
    settings = request.app.state.settings
    rate_limiter = request.app.state.rate_limiter
    client_host = request.client.host if request.client else "unknown"
    rate_limiter.check(f"chat:{client_host}")

    if len(payload.message) > settings.max_question_length:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Question is too long (maximum {settings.max_question_length} characters).",
        )

    if _is_unsupported_non_english_script(payload.message):
        return ChatResponse(
            faq_id=None,
            answer=(
                "TravelMate AI currently supports English-language queries only. "
                "Please enter your travel question in English."
            ),
            matched_question=None,
            category=None,
            similarity_score=0.0,
            match_level="low",
            suggested_categories=SUGGESTED_FALLBACK_CATEGORIES,
            fallback=True,
            unsupported_language=True,
            privacy_mode=payload.privacy_mode,
            response_time_ms=0.0,
        )

    chatbot = request.app.state.chatbot_service
    result = chatbot.answer_question(payload.message)

    # Privacy Mode: do not persist user questions, analytics, or message logs
    if payload.privacy_mode:
        logger.info(
            "Processed private chat query (match_level=%s, fallback=%s, ms=%.2f).",
            result["match_level"],
            result["fallback"],
            result["response_time_ms"],
        )
    else:
        logger.info(
            "Processed chat query (faq_id=%s, score=%.4f, level=%s, ms=%.2f).",
            result["faq_id"],
            result["similarity_score"],
            result["match_level"],
            result["response_time_ms"],
        )
        db.add(
            QueryAnalyticsModel(
                matched_faq_id=result["faq_id"],
                similarity_score=float(result["similarity_score"]),
                match_status=result["match_level"],
                category=result["category"],
                response_time_ms=float(result["response_time_ms"]),
            )
        )
        if result["fallback"]:
            db.add(
                UnansweredQuestionModel(
                    question=payload.message,
                    similarity_score=float(result["similarity_score"]),
                    review_status="pending",
                )
            )
        db.commit()

    return ChatResponse(
        faq_id=result["faq_id"],
        answer=result["answer"],
        matched_question=result["matched_question"],
        category=result["category"],
        similarity_score=result["similarity_score"],
        match_level=result["match_level"],
        source_url=result["source_url"],
        jurisdiction=result["jurisdiction"],
        last_verified=result["last_verified"],
        verification_status=result["verification_status"],
        related_questions=result["related_questions"],
        clarification_options=result["clarification_options"],
        suggested_categories=result["suggested_categories"],
        ambiguous=result["ambiguous"],
        fallback=result["fallback"],
        unsupported_language=False,
        privacy_mode=payload.privacy_mode,
        response_time_ms=result["response_time_ms"],
    )


@router.post("/feedback", response_model=FeedbackResponse, summary="Submit answer rating")
def submit_feedback(
    payload: FeedbackRequest,
    request: Request,
    db: Session = Depends(get_db_from_app),
):
    """Record thumbs-up or thumbs-down feedback unless Privacy Mode is enabled."""
    rate_limiter = request.app.state.rate_limiter
    client_host = request.client.host if request.client else "unknown"
    rate_limiter.check(f"feedback:{client_host}")

    if payload.privacy_mode:
        return FeedbackResponse(
            recorded=False,
            privacy_mode=True,
            message="Privacy Mode is active. Feedback was not persisted to the database.",
        )

    if payload.faq_id is not None:
        faq = db.get(FAQModel, payload.faq_id)
        if faq is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Referenced FAQ '{payload.faq_id}' does not exist.",
            )

    db.add(
        FeedbackModel(
            faq_id=payload.faq_id,
            rating=payload.rating,
            comment=payload.comment,
        )
    )
    db.commit()

    return FeedbackResponse(
        recorded=True,
        privacy_mode=False,
        message="Thank you for your feedback.",
    )
