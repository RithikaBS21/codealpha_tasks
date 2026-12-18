# TravelMate AI — REST API Documentation

Base URL (local default): `http://localhost:8000`  
Interactive Swagger UI: `http://localhost:8000/docs`

---

## 1. Public Knowledge Base Endpoints

### `GET /health`
Returns database connectivity, NLP readiness, indexed FAQ/formulation counts, vocabulary size, and whether admin authentication is configured.

### `GET /api/faqs`
Search, filter, and paginate FAQs stored in SQLite.
- Query parameters:
  - `q` (optional string): Keyword search across question, answer, category, and ID.
  - `category` (optional string): Exact category name or `All`.
  - `verification_status` (optional string): `pending`, `verified`, or `needs_review`.
  - `page` (int >= 1, default `1`)
  - `page_size` (int 1–100, default `12`)

### `GET /api/faqs/{id}`
Returns a single FAQ object by ID (e.g., `FAQ027`) or `404 Not Found`.

### `GET /api/categories`
Returns all 16 categories with FAQ counts plus `total_faqs`, `verified_faqs`, and `pending_faqs`.

### `GET /api/suggestions`
Returns representative starter questions (optionally filtered by `category` and `limit`).

---

## 2. Chatbot & Feedback Endpoints

### `POST /api/chat`
Processes a natural-language travel question through NLTK preprocessing, TF-IDF vectorization, and Cosine Similarity retrieval.

**Request Body:**
```json
{
  "message": "What is a transit visa?",
  "session_id": "example-session",
  "privacy_mode": false
}
```

**Response Body (200 OK):**
```json
{
  "faq_id": "FAQ027",
  "answer": "A transit visa permits a traveller to pass through a country's airport transit zone or territory under specified conditions while travelling onward to another destination...",
  "matched_question": "What is a transit visa?",
  "category": "Visa and Immigration",
  "similarity_score": 1.0,
  "match_level": "high",
  "source_url": null,
  "jurisdiction": "General",
  "last_verified": null,
  "verification_status": "pending",
  "related_questions": [],
  "clarification_options": [],
  "suggested_categories": [],
  "ambiguous": false,
  "fallback": false,
  "unsupported_language": false,
  "privacy_mode": false,
  "response_time_ms": 1.45
}
```

**Validation & Error Codes:**
- `422 Unprocessable Entity`: Empty/whitespace message or exceeds `MAX_QUESTION_LENGTH` (500 chars).
- `429 Too Many Requests`: Exceeded per-client sliding-window rate limit.
- `503 Service Unavailable`: NLTK resources missing on the server.

### `POST /api/feedback`
Records `up` or `down` rating (and optional comment) for an FAQ response. When `privacy_mode: true`, returns `recorded: false` without writing to SQLite.

---

## 3. Protected Administrator Endpoints

All endpoints below (except `/api/admin/login`) require `Authorization: Bearer <access_token>`. If `ADMIN_USERNAME`, `ADMIN_PASSWORD`, or `AUTH_SECRET_KEY` are not configured in backend environment variables, these endpoints return `503 Service Unavailable` instead of remaining open.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/admin/login` | Verify admin credentials (`scrypt`) and issue expiring HS256 JWT |
| `POST` | `/api/admin/logout` | Confirm logout (client clears session token) |
| `POST` | `/api/admin/faqs` | Create FAQ, reject duplicate ID/question (`409`), rebuild TF-IDF index |
| `PUT` | `/api/admin/faqs/{id}` | Update FAQ fields/verification metadata and rebuild TF-IDF index |
| `DELETE` | `/api/admin/faqs/{id}` | Delete FAQ and rebuild TF-IDF index |
| `POST` | `/api/admin/faqs/import` | Validate and import JSON FAQ array, skipping duplicates, rebuild index |
| `GET` | `/api/admin/faqs/export` | Export all managed FAQs from SQLite as JSON |
| `GET` | `/api/admin/analytics` | Compute real KPIs, time series, score buckets, and feedback from SQLite |
| `GET` | `/api/admin/unanswered` | List fallback/low-similarity queries awaiting admin review |
| `PATCH` | `/api/admin/unanswered/{id}` | Update unanswered review status (`pending`, `resolved`, `dismissed`) |
