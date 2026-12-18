"""ORM entities for FAQs, query analytics, feedback, unanswered queries, and admins."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List

from sqlalchemy import DateTime, Float, Integer, JSON, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    """Base SQLAlchemy declarative class."""


class FAQModel(Base):
    """Managed travel FAQ entry stored in SQLite after initial JSON seed."""

    __tablename__ = "faqs"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    category: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    alternative_questions: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    keywords: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    jurisdiction: Mapped[str] = mapped_column(String(120), default="General", nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(32), default="pending", index=True, nullable=False
    )
    last_verified: Mapped[str | None] = mapped_column(String(32), nullable=True)
    related_faq_ids: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    def to_dict(self) -> Dict[str, Any]:
        """Convert ORM row into dictionary compatible with NLP indexer and Pydantic schemas."""
        return {
            "id": self.id,
            "category": self.category,
            "question": self.question,
            "alternative_questions": list(self.alternative_questions or []),
            "answer": self.answer,
            "keywords": list(self.keywords or []),
            "source_url": self.source_url,
            "jurisdiction": self.jurisdiction,
            "verification_status": self.verification_status,
            "last_verified": self.last_verified,
            "related_faq_ids": list(self.related_faq_ids or []),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class QueryAnalyticsModel(Base):
    """Stores anonymized query match metrics (skipped completely in privacy mode)."""

    __tablename__ = "query_analytics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, index=True, nullable=False
    )
    matched_faq_id: Mapped[str | None] = mapped_column(String(32), index=True, nullable=True)
    similarity_score: Mapped[float] = mapped_column(Float, nullable=False)
    match_status: Mapped[str] = mapped_column(String(24), index=True, nullable=False)
    category: Mapped[str | None] = mapped_column(String(120), index=True, nullable=True)
    response_time_ms: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)


class FeedbackModel(Base):
    """Stores user thumbs-up/down ratings for chatbot responses."""

    __tablename__ = "feedback"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    faq_id: Mapped[str | None] = mapped_column(String(32), index=True, nullable=True)
    rating: Mapped[str] = mapped_column(String(16), index=True, nullable=False)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, index=True, nullable=False
    )


class UnansweredQuestionModel(Base):
    """Stores low-similarity travel/unknown queries for admin knowledge-base review."""

    __tablename__ = "unanswered_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    similarity_score: Mapped[float] = mapped_column(Float, nullable=False)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, index=True, nullable=False
    )
    review_status: Mapped[str] = mapped_column(
        String(24), default="pending", index=True, nullable=False
    )


class AdminUserModel(Base):
    """Administrator credentials stored strictly as salted scrypt password hashes."""

    __tablename__ = "admin_users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
