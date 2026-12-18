"""Pydantic schemas for FAQ retrieval, filtering, creation, updates, and import."""

from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


VerificationStatus = Literal["pending", "verified", "needs_review"]


class FAQBase(BaseModel):
    """Shared FAQ attributes."""

    category: str = Field(..., min_length=2, max_length=120)
    question: str = Field(..., min_length=5, max_length=500)
    alternative_questions: List[str] = Field(default_factory=list)
    answer: str = Field(..., min_length=10, max_length=4000)
    keywords: List[str] = Field(default_factory=list)
    source_url: Optional[str] = Field(default=None, max_length=500)
    jurisdiction: str = Field(default="General", min_length=2, max_length=120)
    last_verified: Optional[str] = Field(default=None, max_length=32)
    verification_status: VerificationStatus = Field(default="pending")
    related_faq_ids: List[str] = Field(default_factory=list)

    @field_validator("category", "question", "answer", "jurisdiction")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only.")
        return cleaned

    @field_validator("source_url", "last_verified")
    @classmethod
    def normalize_optional_str(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("source_url")
    @classmethod
    def validate_source_url(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and not (value.startswith("https://") or value.startswith("http://")):
            raise ValueError("source_url must start with http:// or https://")
        return value

    @field_validator("alternative_questions", "keywords", "related_faq_ids")
    @classmethod
    def clean_string_list(cls, values: List[str]) -> List[str]:
        seen = set()
        result: List[str] = []
        for item in values:
            cleaned = str(item).strip()
            if cleaned and cleaned not in seen:
                seen.add(cleaned)
                result.append(cleaned)
        return result


class FAQCreate(FAQBase):
    """Schema for creating a new FAQ (optional custom ID or auto-generated)."""

    id: Optional[str] = Field(default=None, min_length=3, max_length=32)

    @field_validator("id")
    @classmethod
    def clean_id(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip().upper()
        if not cleaned.replace("_", "").replace("-", "").isalnum():
            raise ValueError("FAQ ID must contain only letters, numbers, hyphens, or underscores.")
        return cleaned


class FAQUpdate(BaseModel):
    """Schema for updating an existing FAQ."""

    category: Optional[str] = Field(default=None, min_length=2, max_length=120)
    question: Optional[str] = Field(default=None, min_length=5, max_length=500)
    alternative_questions: Optional[List[str]] = None
    answer: Optional[str] = Field(default=None, min_length=10, max_length=4000)
    keywords: Optional[List[str]] = None
    source_url: Optional[str] = Field(default=None, max_length=500)
    jurisdiction: Optional[str] = Field(default=None, min_length=2, max_length=120)
    last_verified: Optional[str] = Field(default=None, max_length=32)
    verification_status: Optional[VerificationStatus] = None
    related_faq_ids: Optional[List[str]] = None

    @field_validator("source_url")
    @classmethod
    def validate_source_url(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        if not (cleaned.startswith("https://") or cleaned.startswith("http://")):
            raise ValueError("source_url must start with http:// or https://")
        return cleaned


class FAQItem(FAQBase):
    """Full FAQ record returned by API endpoints."""

    id: str
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


class FAQListResponse(BaseModel):
    """Paginated FAQ listing response."""

    items: List[FAQItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class CategorySummary(BaseModel):
    """Category name with number of FAQs in that category."""

    name: str
    count: int


class CategoryListResponse(BaseModel):
    """Summary of all FAQ categories and overall totals."""

    categories: List[CategorySummary]
    total_faqs: int
    verified_faqs: int
    pending_faqs: int


class SuggestionItem(BaseModel):
    """Suggested starter or popular question."""

    id: str
    question: str
    category: str


class SuggestionsResponse(BaseModel):
    """List of starter travel questions."""

    suggestions: List[SuggestionItem]


class FAQImportRequest(BaseModel):
    """Bulk JSON import payload for admin FAQ management."""

    faqs: List[FAQCreate] = Field(..., min_length=1, max_length=500)
    skip_duplicates: bool = Field(default=True)
