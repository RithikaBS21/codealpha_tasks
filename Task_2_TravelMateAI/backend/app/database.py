"""
Database setup, session dependency, JSON-to-SQLite seeding, and admin user bootstrap.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Generator

from fastapi import Request
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from app.config import Settings, get_settings
from app.models.entities import AdminUserModel, Base, FAQModel
from app.utils.security import hash_password


logger = logging.getLogger("travelmate.database")


def create_db_engine(database_url: str):
    """Create SQLAlchemy engine with SQLite foreign-key/threading options when needed."""
    connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
    if database_url.startswith("sqlite:///"):
        db_path = Path(database_url.replace("sqlite:///", "", 1))
        db_path.parent.mkdir(parents=True, exist_ok=True)
    return create_engine(database_url, connect_args=connect_args, future=True)


def init_database(engine, settings: Settings) -> int:
    """Create database tables, seed FAQs from JSON if empty, and sync admin account."""
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)

    with SessionLocal() as db:
        existing_count = db.query(FAQModel).count()
        if existing_count == 0:
            seed_path = Path(settings.faq_seed_path)
            if not seed_path.is_absolute():
                seed_path = Path(__file__).resolve().parent.parent / settings.faq_seed_path
            if seed_path.exists():
                try:
                    raw = json.loads(seed_path.read_text(encoding="utf-8"))
                    if not isinstance(raw, list):
                        raise ValueError("Seed JSON root must be a list of FAQ objects.")
                    for item in raw:
                        db.add(
                            FAQModel(
                                id=str(item["id"]),
                                category=str(item["category"]),
                                question=str(item["question"]),
                                alternative_questions=list(item.get("alternative_questions") or []),
                                answer=str(item["answer"]),
                                keywords=list(item.get("keywords") or []),
                                source_url=item.get("source_url"),
                                jurisdiction=str(item.get("jurisdiction") or "General"),
                                verification_status=str(item.get("verification_status") or "pending"),
                                last_verified=item.get("last_verified"),
                                related_faq_ids=list(item.get("related_faq_ids") or []),
                            )
                        )
                    db.commit()
                    existing_count = len(raw)
                    logger.info("Seeded %d FAQs from %s into SQLite.", existing_count, seed_path.name)
                except (json.JSONDecodeError, KeyError, ValueError) as exc:
                    db.rollback()
                    logger.error("Failed to parse FAQ seed file: %s", exc)
                    raise
            else:
                logger.warning("FAQ seed file not found at %s; starting with empty FAQ table.", seed_path)

        # Bootstrap configured admin account with salted scrypt hash (never plaintext)
        if settings.admin_auth_configured:
            admin = db.execute(
                select(AdminUserModel).where(AdminUserModel.username == settings.admin_username.strip())
            ).scalar_one_or_none()
            new_hash = hash_password(settings.admin_password)
            if admin is None:
                db.add(
                    AdminUserModel(
                        username=settings.admin_username.strip(),
                        password_hash=new_hash,
                    )
                )
                db.commit()
                logger.info("Initialized configured admin account '%s'.", settings.admin_username.strip())
            else:
                # Keep password hash synchronized with environment config when changed
                from app.utils.security import verify_password
                if not verify_password(settings.admin_password, admin.password_hash):
                    admin.password_hash = new_hash
                    db.commit()

    return existing_count


def get_session_factory(database_url: str | None = None):
    """Build an engine and sessionmaker for runtime or tests."""
    settings = get_settings()
    url = database_url or settings.database_url
    engine = create_db_engine(url)
    return engine, sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


def get_db_from_app(request: Request) -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped SQLAlchemy session from app state."""
    SessionLocal = request.app.state.session_factory
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
