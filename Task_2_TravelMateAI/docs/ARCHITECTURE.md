# TravelMate AI — System Architecture

## 1. Overview

TravelMate AI is a full-stack **retrieval-based NLP Travel FAQ Chatbot** built for the **CodeAlpha Artificial Intelligence Internship (Task 2)**. Rather than calling an external generative AI or Large Language Model API, the platform processes travel queries locally using **NLTK**, **Scikit-learn TF-IDF Vectorization**, and **Cosine Similarity** against a curated SQLite knowledge base seeded from JSON.

## 2. High-Level Architecture

```text
+-----------------------------------------------------------------------+
|                       React 19 + Vite + Tailwind                      |
|  Home | AI Assistant | Explore FAQs | History | About | Admin Portal  |
|  Browser Web Speech API (optional)  |  Browser localStorage (History) |
+-----------------------------------+-----------------------------------+
                                    | HTTPS / REST JSON (CORS)
                                    v
+-----------------------------------------------------------------------+
|                     FastAPI + Uvicorn REST Backend                    |
|  Middleware: CORS, Body Size Limit (1 MB), Sliding-Window Rate Limit  |
|  Routes: /health, /api/faqs, /api/categories, /api/suggestions,       |
|          /api/chat, /api/feedback, /api/admin/* (JWT Protected)       |
+-------------------+---------------------------------+-----------------+
                    |                                 |
                    v                                 v
+-----------------------------------+   +-------------------------------+
|       NLP & Similarity Engine     |   |   SQLite + SQLAlchemy ORM     |
| 1. preprocessing.py (NLTK)        |   | - faqs (managed source)       |
| 2. vectorizer.py (TfidfVectorizer)|   | - query_analytics             |
| 3. similarity.py (Cosine Engine)  |   | - feedback                    |
| 4. chatbot.py (Orchestrator)      |   | - unanswered_questions        |
+-----------------------------------+   | - admin_users (scrypt hashes) |
                                        +-------------------------------+
```

## 3. Why React and FastAPI?

- **Why React is used:** React provides component-based state management (theme context, local conversation history, privacy mode, and voice controls), responsive layout updates without full page reloads, and lazy-loaded routes (`AboutPage`, `AdminLoginPage`, `AdminDashboardPage`) for smaller initial bundles.
- **Why FastAPI is used:** FastAPI offers automatic Pydantic request/response validation, clean dependency injection (`get_db_from_app`, `require_admin`), high performance via ASGI/Uvicorn, and built-in interactive OpenAPI/Swagger documentation at `/docs`.
- **How frontend–backend communication works:** The React frontend sends `fetch` JSON requests to `VITE_API_BASE_URL` (default `http://localhost:8000`). Public routes retrieve FAQs and categories; `/api/chat` submits the user's question and `privacy_mode` flag; and `/api/admin/*` routes include an `Authorization: Bearer <token>` JWT header.

## 4. Knowledge Base Source of Truth

On first startup (`app/database.py:init_database`), if the SQLite `faqs` table is empty, TravelMate AI seeds the 208 travel FAQs from `backend/data/faqs.json`. After initialization, **SQLite is the single managed source of truth**. Whenever an administrator creates, edits, deletes, or imports FAQs, `FAQVectorIndex.build_index()` atomically rebuilds the in-memory TF-IDF sparse matrix using a thread-safe `RLock` so concurrent chat queries never read partial state.

## 5. Why No External AI API Is Required

TravelMate AI uses deterministic lexical retrieval (NLTK + TF-IDF + Cosine Similarity) running locally inside the Python backend. Because it retrieves curated answers rather than generating free-form text, it requires **no OpenAI, Gemini, or Azure keys**, works offline once Python packages and NLTK corpora are installed, and avoids generative hallucination of travel rules.

## 6. Folder Structure Notes

The project follows the requested `frontend/` + `backend/` + `docs/` layout inside `Task_2_TravelMateAI/`, adding `backend/app/utils/nltk_compat.py` (for local `nltk_data` path resolution and pure-Python `re` fallback when Windows Application Control blocks the optional `regex` C-extension) and `frontend/vercel.json` (for SPA routing on Vercel).
