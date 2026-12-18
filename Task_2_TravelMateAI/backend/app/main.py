"""
TravelMate AI FastAPI Application Entrypoint.

Initializes SQLite database, seeds initial travel FAQs, builds the cached
TF-IDF vector index, configures CORS and request size limits, and mounts
public, chatbot, and protected administrator API routers.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import select

from app.config import Settings, get_settings
from app.database import create_db_engine, init_database
from app.models.entities import FAQModel
from app.routes import admin as admin_routes
from app.routes import chat as chat_routes
from app.routes import public as public_routes
from app.services.chatbot import TravelChatbotService
from app.services.preprocessing import NLPResourceError, verify_nlp_ready
from app.services.similarity import CosineSimilarityEngine
from app.services.vectorizer import FAQVectorIndex
from app.utils.security import SlidingWindowRateLimiter
from sqlalchemy.orm import sessionmaker


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("travelmate.app")


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    """Application factory supporting both runtime and isolated pytest instances."""
    settings = custom_settings or get_settings()

    @asynccontextmanager
    async def lifespan(app_instance: FastAPI):
        engine = create_db_engine(settings.database_url)
        session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)
        init_database(engine, settings)

        nlp_ready = verify_nlp_ready()

        vector_index = FAQVectorIndex()
        with session_factory() as db:
            faq_rows = db.scalars(select(FAQModel).order_by(FAQModel.id.asc())).all()
            faq_dicts = [row.to_dict() for row in faq_rows]
        indexed_count = vector_index.build_index(faq_dicts)

        similarity_engine = CosineSimilarityEngine(
            vector_index=vector_index,
            high_threshold=settings.similarity_high_threshold,
            moderate_threshold=settings.similarity_moderate_threshold,
            ambiguity_margin=settings.ambiguity_margin,
        )
        chatbot_service = TravelChatbotService(similarity_engine=similarity_engine)

        app_instance.state.settings = settings
        app_instance.state.engine = engine
        app_instance.state.session_factory = session_factory
        app_instance.state.vector_index = vector_index
        app_instance.state.similarity_engine = similarity_engine
        app_instance.state.chatbot_service = chatbot_service
        app_instance.state.nlp_ready = nlp_ready
        app_instance.state.rate_limiter = SlidingWindowRateLimiter(
            max_requests=settings.rate_limit_requests_per_minute,
            window_seconds=60,
        )

        logger.info(
            "TravelMate AI ready: indexed %d FAQs (%d vocabulary terms).",
            indexed_count,
            vector_index.index_stats["vocabulary_size"],
        )
        yield
        engine.dispose()

    app_instance = FastAPI(
        title="TravelMate AI API",
        description=(
            "NLP-powered Travel FAQ Chatbot using NLTK preprocessing, Scikit-learn TF-IDF "
            "vectorization, Cosine Similarity ranking, and SQLite knowledge management."
        ),
        version="1.0.0",
        lifespan=lifespan,
    )

    app_instance.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app_instance.middleware("http")
    async def limit_request_body_size(request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                if int(content_length) > settings.max_request_body_bytes:
                    return JSONResponse(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        content={"detail": "Request payload exceeds maximum allowed size."},
                    )
            except ValueError:
                return JSONResponse(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    content={"detail": "Invalid Content-Length header."},
                )
        return await call_next(request)

    @app_instance.exception_handler(NLPResourceError)
    async def nlp_resource_exception_handler(request: Request, exc: NLPResourceError):
        logger.error("NLP resource failure: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "detail": "NLP language resources are not initialized on the server. Please contact the administrator."
            },
        )

    @app_instance.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        logger.exception("Unhandled server exception on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "An unexpected internal error occurred. Please try again later."},
        )

    app_instance.include_router(public_routes.router)
    app_instance.include_router(chat_routes.router)
    app_instance.include_router(admin_routes.router)

    return app_instance


app = create_app()
