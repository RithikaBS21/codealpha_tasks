"""Pydantic schemas for admin authentication, analytics, and unanswered review."""

from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class AdminLoginRequest(BaseModel):
    """Administrator login credentials."""

    username: str = Field(..., min_length=1, max_length=80)
    password: str = Field(..., min_length=1, max_length=200)


class AdminLoginResponse(BaseModel):
    """Expiring JWT token returned upon successful admin authentication."""

    access_token: str
    token_type: str = "bearer"
    expires_in_seconds: int
    username: str


class TimeSeriesPoint(BaseModel):
    """Daily query count breakdown."""

    date: str
    total: int
    matched: int
    unmatched: int


class CategoryCountPoint(BaseModel):
    """Popularity count per category."""

    category: str
    count: int


class TopFAQPoint(BaseModel):
    """Frequently matched FAQ summary."""

    faq_id: str
    question: str
    category: str
    hits: int


class ScoreBucketPoint(BaseModel):
    """Cosine similarity score histogram bucket."""

    bucket: str
    count: int


class FeedbackDistributionPoint(BaseModel):
    """Thumbs-up vs thumbs-down counts."""

    rating: str
    count: int


class RecentFeedbackItem(BaseModel):
    """Recent feedback submission summary."""

    id: int
    faq_id: Optional[str]
    question: Optional[str]
    rating: str
    comment: Optional[str]
    timestamp: str


class AdminAnalyticsResponse(BaseModel):
    """Live knowledge-base and query analytics computed from SQLite data."""

    total_faqs: int
    total_categories: int
    verified_faqs: int
    pending_faqs: int
    total_queries: int
    successful_matches: int
    unanswered_queries: int
    average_similarity_score: float
    positive_feedback_rate: float
    total_feedback_count: int
    queries_over_time: List[TimeSeriesPoint]
    category_popularity: List[CategoryCountPoint]
    matched_vs_unmatched: List[CategoryCountPoint]
    similarity_distribution: List[ScoreBucketPoint]
    feedback_distribution: List[FeedbackDistributionPoint]
    frequently_asked_questions: List[TopFAQPoint]
    recent_feedback: List[RecentFeedbackItem]


class UnansweredQuestionItem(BaseModel):
    """Unanswered or low-similarity user query awaiting admin review."""

    id: int
    question: str
    similarity_score: float
    timestamp: str
    review_status: Literal["pending", "resolved", "dismissed"]


class UnansweredListResponse(BaseModel):
    """List of unanswered questions."""

    items: List[UnansweredQuestionItem]
    total: int


class UnansweredStatusUpdate(BaseModel):
    """Admin review status update for an unanswered query."""

    review_status: Literal["pending", "resolved", "dismissed"]


class FAQImportResponse(BaseModel):
    """Summary of bulk FAQ JSON import."""

    imported_count: int
    skipped_count: int
    total_faqs: int
