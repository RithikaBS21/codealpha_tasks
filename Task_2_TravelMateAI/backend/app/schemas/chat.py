"""Pydantic schemas for chat queries and feedback submissions."""

from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class ChatRequest(BaseModel):
    """Incoming natural-language travel question from a user."""

    message: str = Field(..., min_length=1, max_length=1000)
    session_id: Optional[str] = Field(default=None, max_length=120)
    privacy_mode: bool = Field(default=False)

    @field_validator("message")
    @classmethod
    def strip_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Please enter a travel question before sending.")
        return cleaned


class RelatedQuestionItem(BaseModel):
    """Related FAQ suggestion shown below a chatbot answer."""

    id: str
    question: str
    category: str


class ClarificationOption(BaseModel):
    """Clarifying FAQ candidate when multiple topics score similarly."""

    id: str
    question: str
    category: str
    similarity_score: float


class ChatResponse(BaseModel):
    """Structured chatbot answer returned by POST /api/chat."""

    faq_id: Optional[str] = None
    answer: str
    matched_question: Optional[str] = None
    category: Optional[str] = None
    similarity_score: float
    match_level: Literal["high", "moderate", "low"]
    source_url: Optional[str] = None
    jurisdiction: Optional[str] = None
    last_verified: Optional[str] = None
    verification_status: Optional[str] = None
    related_questions: List[RelatedQuestionItem] = Field(default_factory=list)
    clarification_options: List[ClarificationOption] = Field(default_factory=list)
    suggested_categories: List[str] = Field(default_factory=list)
    ambiguous: bool = False
    fallback: bool = False
    unsupported_language: bool = False
    privacy_mode: bool = False
    response_time_ms: float = 0.0


class FeedbackRequest(BaseModel):
    """User thumbs-up / thumbs-down rating for a chatbot answer."""

    faq_id: Optional[str] = Field(default=None, max_length=32)
    rating: Literal["up", "down"]
    comment: Optional[str] = Field(default=None, max_length=500)
    privacy_mode: bool = Field(default=False)

    @field_validator("comment")
    @classmethod
    def clean_comment(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class FeedbackResponse(BaseModel):
    """Response confirming whether feedback was stored (respecting privacy mode)."""

    recorded: bool
    privacy_mode: bool
    message: str
