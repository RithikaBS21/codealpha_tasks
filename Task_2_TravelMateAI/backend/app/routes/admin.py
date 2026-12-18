"""Protected administrator endpoints for FAQ CRUD, import/export, and analytics."""

from __future__ import annotations

import logging
import re
from collections import Counter, defaultdict
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db_from_app
from app.models.entities import (
    AdminUserModel,
    FAQModel,
    FeedbackModel,
    QueryAnalyticsModel,
    UnansweredQuestionModel,
)
from app.schemas.admin import (
    AdminAnalyticsResponse,
    AdminLoginRequest,
    AdminLoginResponse,
    CategoryCountPoint,
    FAQImportResponse,
    FeedbackDistributionPoint,
    RecentFeedbackItem,
    ScoreBucketPoint,
    TimeSeriesPoint,
    TopFAQPoint,
    UnansweredListResponse,
    UnansweredQuestionItem,
    UnansweredStatusUpdate,
)
from app.schemas.faq import FAQCreate, FAQImportRequest, FAQItem, FAQUpdate
from app.utils.security import (
    create_access_token,
    decode_access_token,
    verify_password,
)

router = APIRouter(prefix="/api/admin", tags=["Admin Management"])
logger = logging.getLogger("travelmate.admin")


def _require_auth_configured(request: Request):
    settings = request.app.state.settings
    if not settings.admin_auth_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Administrator authentication is not securely configured. "
                "Set ADMIN_USERNAME, ADMIN_PASSWORD, and AUTH_SECRET_KEY (min 16 chars) in backend .env."
            ),
        )
    return settings


def require_admin(
    request: Request,
    authorization: Optional[str] = Header(default=None),
) -> str:
    """Validate Bearer JWT token and return authenticated admin username."""
    settings = _require_auth_configured(request)
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization Bearer token.",
        )
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token, settings.auth_secret_key)
    return str(payload["sub"])


def _rebuild_vector_index(request: Request, db: Session) -> int:
    """Reload all FAQs from SQLite and rebuild the in-memory TF-IDF index atomically."""
    rows = db.scalars(select(FAQModel).order_by(FAQModel.id.asc())).all()
    faq_dicts = [row.to_dict() for row in rows]
    count = request.app.state.vector_index.build_index(faq_dicts)
    logger.info("Rebuilt TF-IDF vector index with %d FAQs.", count)
    return count


def _generate_next_faq_id(db: Session) -> str:
    """Generate the next sequential FAQxxx identifier."""
    existing_ids = db.scalars(select(FAQModel.id)).all()
    max_num = 0
    for fid in existing_ids:
        match = re.match(r"^FAQ(\d+)$", fid.upper())
        if match:
            max_num = max(max_num, int(match.group(1)))
    return f"FAQ{max_num + 1:03d}"


@router.post("/login", response_model=AdminLoginResponse, summary="Administrator login")
def admin_login(
    payload: AdminLoginRequest,
    request: Request,
    db: Session = Depends(get_db_from_app),
):
    """Authenticate administrator credentials and issue an expiring JWT token."""
    settings = _require_auth_configured(request)
    client_host = request.client.host if request.client else "unknown"
    request.app.state.rate_limiter.check(f"admin_login:{client_host}")

    admin = db.execute(
        select(AdminUserModel).where(AdminUserModel.username == payload.username.strip())
    ).scalar_one_or_none()

    if admin is None or not verify_password(payload.password, admin.password_hash):
        logger.warning("Failed admin login attempt for username '%s'.", payload.username.strip())
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrator username or password.",
        )

    token, expires_in = create_access_token(
        username=admin.username,
        secret_key=settings.auth_secret_key,
        expires_minutes=settings.token_expiry_minutes,
    )
    return AdminLoginResponse(
        access_token=token,
        expires_in_seconds=expires_in,
        username=admin.username,
    )


@router.post("/logout", summary="Administrator logout")
def admin_logout(admin_user: str = Depends(require_admin)):
    """Confirm logout so client clears stored session token."""
    logger.info("Admin '%s' logged out.", admin_user)
    return {"logged_out": True, "username": admin_user}


@router.post("/faqs", response_model=FAQItem, status_code=status.HTTP_201_CREATED, summary="Create FAQ")
def create_faq(
    payload: FAQCreate,
    request: Request,
    db: Session = Depends(get_db_from_app),
    admin_user: str = Depends(require_admin),
):
    """Add a new FAQ to SQLite and rebuild the TF-IDF vector index."""
    faq_id = payload.id or _generate_next_faq_id(db)

    if db.get(FAQModel, faq_id) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An FAQ with ID '{faq_id}' already exists.",
        )

    duplicate_q = db.execute(
        select(FAQModel).where(func.lower(FAQModel.question) == payload.question.lower())
    ).scalar_one_or_none()
    if duplicate_q is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An FAQ with this primary question already exists ({duplicate_q.id}).",
        )

    row = FAQModel(
        id=faq_id,
        category=payload.category,
        question=payload.question,
        alternative_questions=payload.alternative_questions,
        answer=payload.answer,
        keywords=payload.keywords,
        source_url=payload.source_url,
        jurisdiction=payload.jurisdiction,
        verification_status=payload.verification_status,
        last_verified=payload.last_verified,
        related_faq_ids=payload.related_faq_ids,
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    _rebuild_vector_index(request, db)
    logger.info("Admin '%s' created FAQ '%s'.", admin_user, faq_id)
    return FAQItem(**row.to_dict())


@router.put("/faqs/{faq_id}", response_model=FAQItem, summary="Update FAQ")
def update_faq(
    faq_id: str,
    payload: FAQUpdate,
    request: Request,
    db: Session = Depends(get_db_from_app),
    admin_user: str = Depends(require_admin),
):
    """Update an existing FAQ and rebuild the TF-IDF vector index."""
    row = db.get(FAQModel, faq_id)
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"FAQ '{faq_id}' was not found.",
        )

    updates = payload.model_dump(exclude_unset=True)
    if "question" in updates and updates["question"] is not None:
        new_q = updates["question"].strip()
        duplicate_q = db.execute(
            select(FAQModel).where(
                func.lower(FAQModel.question) == new_q.lower(),
                FAQModel.id != faq_id,
            )
        ).scalar_one_or_none()
        if duplicate_q is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Another FAQ ({duplicate_q.id}) already uses this question.",
            )
        row.question = new_q

    for field in [
        "category",
        "alternative_questions",
        "answer",
        "keywords",
        "source_url",
        "jurisdiction",
        "last_verified",
        "verification_status",
        "related_faq_ids",
    ]:
        if field in updates:
            setattr(row, field, updates[field])

    db.commit()
    db.refresh(row)
    _rebuild_vector_index(request, db)
    logger.info("Admin '%s' updated FAQ '%s'.", admin_user, faq_id)
    return FAQItem(**row.to_dict())


@router.delete("/faqs/{faq_id}", summary="Delete FAQ")
def delete_faq(
    faq_id: str,
    request: Request,
    db: Session = Depends(get_db_from_app),
    admin_user: str = Depends(require_admin),
):
    """Delete an FAQ from SQLite and rebuild the TF-IDF vector index."""
    row = db.get(FAQModel, faq_id)
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"FAQ '{faq_id}' was not found.",
        )

    db.delete(row)
    db.commit()
    total_remaining = _rebuild_vector_index(request, db)
    logger.info("Admin '%s' deleted FAQ '%s'.", admin_user, faq_id)
    return {"deleted": True, "id": faq_id, "remaining_faqs": total_remaining}


@router.post("/faqs/import", response_model=FAQImportResponse, summary="Import FAQs from JSON")
def import_faqs(
    payload: FAQImportRequest,
    request: Request,
    db: Session = Depends(get_db_from_app),
    admin_user: str = Depends(require_admin),
):
    """Validate and import FAQs from JSON while preventing duplicate IDs or questions."""
    existing_ids = set(db.scalars(select(FAQModel.id)).all())
    existing_questions = {
        q.strip().lower() for q in db.scalars(select(FAQModel.question)).all()
    }

    imported = 0
    skipped = 0

    for item in payload.faqs:
        faq_id = item.id or _generate_next_faq_id(db)
        norm_q = item.question.strip().lower()

        if faq_id in existing_ids or norm_q in existing_questions:
            if payload.skip_duplicates:
                skipped += 1
                continue
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Duplicate FAQ detected during import (id='{faq_id}').",
            )

        db.add(
            FAQModel(
                id=faq_id,
                category=item.category,
                question=item.question,
                alternative_questions=item.alternative_questions,
                answer=item.answer,
                keywords=item.keywords,
                source_url=item.source_url,
                jurisdiction=item.jurisdiction,
                verification_status=item.verification_status,
                last_verified=item.last_verified,
                related_faq_ids=item.related_faq_ids,
            )
        )
        existing_ids.add(faq_id)
        existing_questions.add(norm_q)
        imported += 1

    db.commit()
    total_faqs = _rebuild_vector_index(request, db)
    logger.info("Admin '%s' imported %d FAQs (%d skipped).", admin_user, imported, skipped)
    return FAQImportResponse(imported_count=imported, skipped_count=skipped, total_faqs=total_faqs)


@router.get("/faqs/export", response_model=List[FAQItem], summary="Export all FAQs as JSON")
def export_faqs(
    db: Session = Depends(get_db_from_app),
    admin_user: str = Depends(require_admin),
):
    """Export the full managed FAQ knowledge base from SQLite."""
    rows = db.scalars(select(FAQModel).order_by(FAQModel.id.asc())).all()
    return [FAQItem(**row.to_dict()) for row in rows]


@router.get("/analytics", response_model=AdminAnalyticsResponse, summary="Knowledge base & query analytics")
def get_analytics(
    db: Session = Depends(get_db_from_app),
    admin_user: str = Depends(require_admin),
):
    """Compute real analytics directly from SQLite records (no synthetic data)."""
    faqs = db.scalars(select(FAQModel)).all()
    faq_by_id = {f.id: f for f in faqs}
    total_faqs = len(faqs)
    total_categories = len({f.category for f in faqs})
    verified_faqs = sum(1 for f in faqs if f.verification_status == "verified")
    pending_faqs = total_faqs - verified_faqs

    queries = db.scalars(select(QueryAnalyticsModel).order_by(QueryAnalyticsModel.timestamp.asc())).all()
    total_queries = len(queries)
    successful_matches = sum(1 for q in queries if q.match_status in ("high", "moderate"))
    unanswered_queries = total_queries - successful_matches

    avg_score = (
        round(sum(q.similarity_score for q in queries) / total_queries, 4)
        if total_queries > 0
        else 0.0
    )

    # Queries over time (grouped by UTC calendar date)
    daily_buckets: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "matched": 0, "unmatched": 0})
    category_counter: Counter[str] = Counter()
    faq_hit_counter: Counter[str] = Counter()
    score_buckets = {"0.00-0.34": 0, "0.35-0.64": 0, "0.65-1.00": 0}

    for q in queries:
        day_str = q.timestamp.strftime("%Y-%m-%d")
        daily_buckets[day_str]["total"] += 1
        if q.match_status in ("high", "moderate"):
            daily_buckets[day_str]["matched"] += 1
            if q.category:
                category_counter[q.category] += 1
            if q.matched_faq_id:
                faq_hit_counter[q.matched_faq_id] += 1
        else:
            daily_buckets[day_str]["unmatched"] += 1

        if q.similarity_score >= 0.65:
            score_buckets["0.65-1.00"] += 1
        elif q.similarity_score >= 0.35:
            score_buckets["0.35-0.64"] += 1
        else:
            score_buckets["0.00-0.34"] += 1

    queries_over_time = [
        TimeSeriesPoint(
            date=day,
            total=vals["total"],
            matched=vals["matched"],
            unmatched=vals["unmatched"],
        )
        for day, vals in sorted(daily_buckets.items())
    ]

    category_popularity = [
        CategoryCountPoint(category=cat, count=cnt)
        for cat, cnt in category_counter.most_common(10)
    ]

    matched_vs_unmatched = [
        CategoryCountPoint(category="Matched (High/Moderate)", count=successful_matches),
        CategoryCountPoint(category="Unmatched (Fallback)", count=unanswered_queries),
    ] if total_queries > 0 else []

    similarity_distribution = [
        ScoreBucketPoint(bucket=label, count=cnt)
        for label, cnt in score_buckets.items()
    ] if total_queries > 0 else []

    frequently_asked_questions: List[TopFAQPoint] = []
    for fid, hits in faq_hit_counter.most_common(8):
        faq_obj = faq_by_id.get(fid)
        if faq_obj:
            frequently_asked_questions.append(
                TopFAQPoint(
                    faq_id=fid,
                    question=faq_obj.question,
                    category=faq_obj.category,
                    hits=hits,
                )
            )

    feedback_rows = db.scalars(
        select(FeedbackModel).order_by(FeedbackModel.timestamp.desc())
    ).all()
    total_feedback = len(feedback_rows)
    up_count = sum(1 for fb in feedback_rows if fb.rating == "up")
    down_count = total_feedback - up_count
    positive_rate = round((up_count / total_feedback) * 100.0, 1) if total_feedback > 0 else 0.0

    feedback_distribution = (
        [
            FeedbackDistributionPoint(rating="Helpful (Thumbs Up)", count=up_count),
            FeedbackDistributionPoint(rating="Needs Improvement (Thumbs Down)", count=down_count),
        ]
        if total_feedback > 0
        else []
    )

    recent_feedback = [
        RecentFeedbackItem(
            id=fb.id,
            faq_id=fb.faq_id,
            question=faq_by_id[fb.faq_id].question if fb.faq_id and fb.faq_id in faq_by_id else None,
            rating=fb.rating,
            comment=fb.comment,
            timestamp=fb.timestamp.isoformat(),
        )
        for fb in feedback_rows[:10]
    ]

    return AdminAnalyticsResponse(
        total_faqs=total_faqs,
        total_categories=total_categories,
        verified_faqs=verified_faqs,
        pending_faqs=pending_faqs,
        total_queries=total_queries,
        successful_matches=successful_matches,
        unanswered_queries=unanswered_queries,
        average_similarity_score=avg_score,
        positive_feedback_rate=positive_rate,
        total_feedback_count=total_feedback,
        queries_over_time=queries_over_time,
        category_popularity=category_popularity,
        matched_vs_unmatched=matched_vs_unmatched,
        similarity_distribution=similarity_distribution,
        feedback_distribution=feedback_distribution,
        frequently_asked_questions=frequently_asked_questions,
        recent_feedback=recent_feedback,
    )


@router.get("/unanswered", response_model=UnansweredListResponse, summary="List unanswered questions")
def list_unanswered(
    review_status: Optional[str] = Query(default=None),
    db: Session = Depends(get_db_from_app),
    admin_user: str = Depends(require_admin),
):
    """Retrieve unanswered/low-similarity queries recorded outside Privacy Mode."""
    stmt = select(UnansweredQuestionModel)
    if review_status and review_status != "all":
        stmt = stmt.where(UnansweredQuestionModel.review_status == review_status)
    rows = db.scalars(stmt.order_by(UnansweredQuestionModel.timestamp.desc()).limit(200)).all()
    items = [
        UnansweredQuestionItem(
            id=row.id,
            question=row.question,
            similarity_score=round(row.similarity_score, 4),
            timestamp=row.timestamp.isoformat(),
            review_status=row.review_status,  # type: ignore[arg-type]
        )
        for row in rows
    ]
    return UnansweredListResponse(items=items, total=len(items))


@router.patch("/unanswered/{question_id}", summary="Update unanswered question review status")
def update_unanswered_status(
    question_id: int,
    payload: UnansweredStatusUpdate,
    db: Session = Depends(get_db_from_app),
    admin_user: str = Depends(require_admin),
):
    """Mark an unanswered query as pending, resolved, or dismissed."""
    row = db.get(UnansweredQuestionModel, question_id)
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unanswered question {question_id} not found.",
        )
    row.review_status = payload.review_status
    db.commit()
    return {"id": row.id, "review_status": row.review_status}
