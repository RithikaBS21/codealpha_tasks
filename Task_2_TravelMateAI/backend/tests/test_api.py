"""Automated FastAPI integration tests covering public, chat, privacy, auth, and admin endpoints."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


FAQ_SEED = str(Path(__file__).resolve().parent.parent / "data" / "faqs.json")


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_travelmate.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        faq_seed_path=FAQ_SEED,
        admin_username="testadmin",
        admin_password="TestStrongPassword!123",
        auth_secret_key="pytest-secret-key-at-least-32-characters",
        rate_limit_requests_per_minute=300,
    )
    app = create_app(settings)
    with TestClient(app) as test_client:
        yield test_client


def test_health_and_public_faqs(client: TestClient):
    health = client.get("/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["faqs_indexed"] >= 200
    assert body["nlp_ready"] is True

    cats = client.get("/api/categories")
    assert cats.status_code == 200
    assert len(cats.json()["categories"]) == 16

    faqs = client.get("/api/faqs?category=Visa+and+Immigration&page=1&page_size=5")
    assert faqs.status_code == 200
    assert len(faqs.json()["items"]) == 5

    single = client.get("/api/faqs/FAQ027")
    assert single.status_code == 200
    assert single.json()["id"] == "FAQ027"

    missing = client.get("/api/faqs/FAQ99999")
    assert missing.status_code == 404


def test_chat_validation_and_unsupported_languages(client: TestClient):
    empty_res = client.post("/api/chat", json={"message": "   ", "privacy_mode": False})
    assert empty_res.status_code == 422

    too_long = client.post("/api/chat", json={"message": "a " * 300, "privacy_mode": False})
    assert too_long.status_code == 422

    non_english = client.post("/api/chat", json={"message": "नमस्ते मुझे मदद चाहिए", "privacy_mode": False})
    assert non_english.status_code == 200
    assert non_english.json()["unsupported_language"] is True
    assert non_english.json()["fallback"] is True


def test_privacy_mode_prevents_persistence(client: TestClient):
    # Login as admin to inspect analytics & unanswered counts
    login_res = client.post(
        "/api/admin/login",
        json={"username": "testadmin", "password": "TestStrongPassword!123"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Send a private travel query and a private unanswered query and private feedback
    r1 = client.post("/api/chat", json={"message": "What is a transit visa?", "privacy_mode": True})
    assert r1.status_code == 200
    assert r1.json()["privacy_mode"] is True
    assert r1.json()["faq_id"] == "FAQ027"

    r2 = client.post("/api/chat", json={"message": "Explain quantum entanglement", "privacy_mode": True})
    assert r2.status_code == 200
    assert r2.json()["fallback"] is True

    fb = client.post(
        "/api/feedback",
        json={"faq_id": "FAQ027", "rating": "up", "privacy_mode": True},
    )
    assert fb.status_code == 200
    assert fb.json()["recorded"] is False

    # Analytics & unanswered must remain 0!
    analytics = client.get("/api/admin/analytics", headers=headers).json()
    unanswered = client.get("/api/admin/unanswered", headers=headers).json()
    assert analytics["total_queries"] == 0
    assert analytics["total_feedback_count"] == 0
    assert unanswered["total"] == 0


def test_non_private_chat_and_feedback_update_analytics(client: TestClient):
    client.post("/api/chat", json={"message": "What is a forex card?", "privacy_mode": False})
    client.post("/api/chat", json={"message": "How to compile C++ templates?", "privacy_mode": False})
    fb = client.post("/api/feedback", json={"faq_id": "FAQ092", "rating": "up", "privacy_mode": False})
    assert fb.status_code == 200
    assert fb.json()["recorded"] is True

    token = client.post(
        "/api/admin/login",
        json={"username": "testadmin", "password": "TestStrongPassword!123"},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    analytics = client.get("/api/admin/analytics", headers=headers).json()
    assert analytics["total_queries"] == 2
    assert analytics["successful_matches"] == 1
    assert analytics["unanswered_queries"] == 1
    assert analytics["total_feedback_count"] == 1
    assert analytics["positive_feedback_rate"] == 100.0

    unanswered = client.get("/api/admin/unanswered", headers=headers).json()
    assert unanswered["total"] == 1
    assert "C++" in unanswered["items"][0]["question"]


def test_admin_auth_and_faq_crud_rebuilds_index(client: TestClient):
    # Unauthenticated mutation must fail
    unauth = client.post(
        "/api/admin/faqs",
        json={
            "category": "Travel Preparation",
            "question": "Can I pack a mini umbrella?",
            "answer": "Compact foldable umbrellas are generally allowed in cabin bags.",
        },
    )
    assert unauth.status_code == 401

    bad_login = client.post(
        "/api/admin/login",
        json={"username": "testadmin", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    token = client.post(
        "/api/admin/login",
        json={"username": "testadmin", "password": "TestStrongPassword!123"},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create new FAQ
    created_res = client.post(
        "/api/admin/faqs",
        headers=headers,
        json={
            "category": "Travel Preparation",
            "question": "What is a capsule hotel in Japan?",
            "alternative_questions": ["How do Japanese capsule pods work?"],
            "answer": "A capsule hotel offers compact sleeping pods with shared bathrooms and lockers.",
            "keywords": ["capsule hotel", "Japan"],
            "jurisdiction": "Japan",
            "verification_status": "verified",
            "last_verified": "2026-12-18",
        },
    )
    assert created_res.status_code == 201
    new_id = created_res.json()["id"]

    # Immediately query chatbot for the newly added FAQ (verifies index rebuild!)
    chat_res = client.post(
        "/api/chat",
        json={"message": "What is a capsule hotel in Japan?", "privacy_mode": True},
    ).json()
    assert chat_res["faq_id"] == new_id
    assert chat_res["fallback"] is False

    # Duplicate question rejected with 409
    dup_res = client.post(
        "/api/admin/faqs",
        headers=headers,
        json={
            "category": "Travel Preparation",
            "question": "What is a capsule hotel in Japan?",
            "answer": "Duplicate answer text here.",
        },
    )
    assert dup_res.status_code == 409

    # Update FAQ
    upd_res = client.put(
        f"/api/admin/faqs/{new_id}",
        headers=headers,
        json={"answer": "Updated capsule hotel description with locker details."},
    )
    assert upd_res.status_code == 200
    assert "Updated capsule hotel" in upd_res.json()["answer"]

    # Delete FAQ
    del_res = client.delete(f"/api/admin/faqs/{new_id}", headers=headers)
    assert del_res.status_code == 200
    assert client.get(f"/api/faqs/{new_id}").status_code == 404


def test_admin_routes_disabled_when_auth_not_configured(tmp_path):
    db_file = tmp_path / "unconfigured.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        faq_seed_path=FAQ_SEED,
        admin_username="",
        admin_password="",
        auth_secret_key="",
    )
    app = create_app(settings)
    with TestClient(app) as unconfigured_client:
        res = unconfigured_client.post(
            "/api/admin/login",
            json={"username": "admin", "password": "anything"},
        )
        assert res.status_code == 503
