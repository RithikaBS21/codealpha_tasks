"""Public read-only endpoints for health checks, FAQs, categories, and suggestions."""

from __future__ import annotations

import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session

from app.database import get_db_from_app
from app.models.entities import FAQModel
from app.schemas.faq import (
    CategoryListResponse,
    CategorySummary,
    FAQItem,
    FAQListResponse,
    SuggestionItem,
    SuggestionsResponse,
)

router = APIRouter(tags=["Public Knowledge Base"])


@router.get("/health", summary="Service health check")
def health_check(request: Request, db: Session = Depends(get_db_from_app)):
    """Verify database connectivity, NLP vector index status, and configuration state."""
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    vector_index = request.app.state.vector_index
    stats = vector_index.index_stats
    settings = request.app.state.settings

    if not db_ok:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database health check failed.",
        )

    return {
        "status": "ok",
        "app_name": settings.app_name,
        "database": "connected",
        "faqs_indexed": stats["faq_count"],
        "formulations_indexed": stats["formulation_count"],
        "vocabulary_size": stats["vocabulary_size"],
        "nlp_ready": bool(request.app.state.nlp_ready),
        "admin_auth_configured": settings.admin_auth_configured,
    }


@router.get("/api/faqs", response_model=FAQListResponse, summary="Search and list FAQs")
def list_faqs(
    q: Optional[str] = Query(default=None, max_length=200, description="Search keyword or phrase"),
    category: Optional[str] = Query(default=None, max_length=120, description="Filter by category"),
    verification_status: Optional[str] = Query(
        default=None, description="Filter by verification status (pending, verified, needs_review)"
    ),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db_from_app),
):
    """Return paginated FAQs with optional text search and category filtering."""
    stmt = select(FAQModel)

    if category and category.lower() != "all":
        stmt = stmt.where(FAQModel.category == category)

    if verification_status and verification_status.lower() != "all":
        stmt = stmt.where(FAQModel.verification_status == verification_status)

    if q and q.strip():
        pattern = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(FAQModel.question).like(pattern),
                func.lower(FAQModel.answer).like(pattern),
                func.lower(FAQModel.category).like(pattern),
                func.lower(FAQModel.id).like(pattern),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = max(1, math.ceil(total / page_size))
    offset = (page - 1) * page_size

    rows = db.scalars(stmt.order_by(FAQModel.id.asc()).offset(offset).limit(page_size)).all()
    return FAQListResponse(
        items=[FAQItem(**row.to_dict()) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/api/faqs/{faq_id}", response_model=FAQItem, summary="Get single FAQ by ID")
def get_faq(faq_id: str, db: Session = Depends(get_db_from_app)):
    """Retrieve a single FAQ item by its unique ID."""
    row = db.get(FAQModel, faq_id)
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"FAQ '{faq_id}' was not found.",
        )
    return FAQItem(**row.to_dict())


@router.get("/api/categories", response_model=CategoryListResponse, summary="List FAQ categories")
def list_categories(db: Session = Depends(get_db_from_app)):
    """Return all categories with live counts computed from SQLite."""
    rows = db.execute(
        select(FAQModel.category, func.count(FAQModel.id))
        .group_by(FAQModel.category)
        .order_by(FAQModel.category.asc())
    ).all()

    total_faqs = db.scalar(select(func.count(FAQModel.id))) or 0
    verified_faqs = (
        db.scalar(
            select(func.count(FAQModel.id)).where(FAQModel.verification_status == "verified")
        )
        or 0
    )
    pending_faqs = max(0, total_faqs - verified_faqs)

    return CategoryListResponse(
        categories=[CategorySummary(name=cat, count=cnt) for cat, cnt in rows],
        total_faqs=total_faqs,
        verified_faqs=verified_faqs,
        pending_faqs=pending_faqs,
    )


@router.get("/api/suggestions", response_model=SuggestionsResponse, summary="Get suggested questions")
def get_suggestions(
    category: Optional[str] = Query(default=None, max_length=120),
    limit: int = Query(default=6, ge=1, le=20),
    db: Session = Depends(get_db_from_app),
):
    """Return representative starter travel questions across categories or for one category."""
    stmt = select(FAQModel)
    if category and category.lower() != "all":
        stmt = stmt.where(FAQModel.category == category)
        rows = db.scalars(stmt.order_by(FAQModel.id.asc()).limit(limit)).all()
    else:
        # Pick diverse starter questions across different categories
        all_rows = db.scalars(stmt.order_by(FAQModel.id.asc())).all()
        seen_cats = set()
        rows = []
        for item in all_rows:
            if item.category not in seen_cats:
                rows.append(item)
                seen_cats.add(item.category)
            if len(rows) >= limit:
                break

    return SuggestionsResponse(
        suggestions=[
            SuggestionItem(id=item.id, question=item.question, category=item.category)
            for item in rows
        ]
    )
