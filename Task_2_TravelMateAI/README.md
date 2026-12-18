# TravelMate AI — NLP-Powered Travel FAQ Chatbot

> **Your Questions. Your Journey. One Assistant.**  
> Completed for the **CodeAlpha Artificial Intelligence Internship — Task 2**

TravelMate AI is a full-stack, retrieval-based Travel FAQ platform powered by **Natural Language Processing (NLTK)**, **TF-IDF Vectorization (Scikit-learn)**, and **Cosine Similarity**. It matches natural-language questions against a curated knowledge base of **208 travel FAQs** across **16 categories** (tailored for Indian domestic/international travellers and global audiences) without requiring any external generative AI API keys.

---

## Features

- **Real NLP Retrieval Engine:** NLTK Unicode normalization, negation-preserving contraction handling, abbreviation/synonym normalization, stopword removal, POS-aware WordNet lemmatization, unigram/bigram TF-IDF, and cosine similarity with deduplication and ambiguity detection.
- **208 Curated Travel FAQs (16 Categories):** Flights & Airports, Baggage & Luggage, Visa & Immigration, Passport & Travel Documents, Hotels & Accommodation, Local Transportation, Travel Insurance, Currency & Forex, Travel Safety & Emergencies, International Travel, Booking/Cancellation/Refunds, Travel Preparation, Airport Security, Customs & Duty-Free, Solo Travel, and Travel with Children & Pets.
- **Interactive AI Assistant:** Suggested prompts, similarity score badges (`FAQ Match: XX%`) with non-accuracy disclaimers, related question chips, ambiguity clarification options, copy & thumbs-up/down feedback, and retry on errors.
- **Optional Voice Input & Text-to-Speech:** Browser Web Speech API microphone dictation (editable before sending) and answer playback with voice selection, with full graceful fallback for unsupported browsers.
- **Explore FAQs & Local Chat History:** Debounced search, category & verification filters, pagination, one-click *Ask AI*, searchable browser `localStorage` chat history, rename, delete, and `.txt` export.
- **Functional Privacy Mode:** Stops writing to `localStorage` and skips backend analytics, unanswered logs, feedback persistence, and query logging.
- **Protected Admin Dashboard:** Salted `scrypt` password hashing + expiring HS256 JWT tokens, 5 Recharts visualizations built strictly from real SQLite data, FAQ CRUD with automatic thread-safe TF-IDF index rebuild, JSON import/export, and unanswered query review.

---

## Technology Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS 3, React Router 7, Lucide React, Recharts, Browser Web Speech API
- **Backend:** Python 3.14, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2, PyJWT, SQLite
- **NLP:** NLTK (`punkt_tab`, `stopwords`, `wordnet`, `omw-1.4`, `averaged_perceptron_tagger_eng`), Scikit-learn (`TfidfVectorizer`, `cosine_similarity`), NumPy, SciPy

---

## System Architecture

```text
React + Vite UI (localStorage History + Web Speech API)
        │  REST JSON (CORS)
        ▼
FastAPI Backend (Validation + Rate Limit + JWT Admin Auth)
        │
        ├──► NLTK Preprocessing (Normalize, Negations, Lemmatize)
        ├──► Cached TF-IDF Vectorizer (Unigrams + Bigrams, 832 formulations)
        ├──► Cosine Similarity Engine (Dedupe + Thresholds + OOV Guard)
        └──► SQLite via SQLAlchemy (Seeded from data/faqs.json)
```

For detailed diagrams and explanations, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/NLP_PIPELINE.md](docs/NLP_PIPELINE.md).

---

## Local Setup & Execution (Windows PowerShell)

### 1. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env to set strong ADMIN_USERNAME, ADMIN_PASSWORD, and AUTH_SECRET_KEY
python scripts/setup_nltk.py
python -m uvicorn app.main:app --reload
```
- Backend API: `http://localhost:8000`
- Swagger API Docs: `http://localhost:8000/docs`

### 2. Frontend Setup
```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```
- Frontend UI: `http://localhost:5173`

*(Note: On Windows 11 with Smart App Control, `frontend/package.json` uses `@rollup/wasm-node`, `esbuild-wasm`, and pure-JS Tailwind CSS v3 so Vite builds without unsigned native `.node` binaries. See [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) for troubleshooting.)*

---

## Testing & NLP Evaluation Results

- **Pytest Suite (`python -m pytest -p no:faulthandler -p no:cov -v`):** **14/14 passed** covering NLP preprocessing, negation retention, TF-IDF caching/rebuilds, Privacy Mode DB isolation, admin auth (`401`/`503`), and FAQ CRUD.
- **Held-Out NLP Evaluation (`python scripts/evaluate_nlp.py` on 28 separate queries):**
  - Top-1 Retrieval Accuracy: `85.71%` (`0.8571`)
  - Top-3 Retrieval Accuracy: `90.48%` (`0.9048`)
  - Supported vs Unsupported Precision: `0.9091` | Recall: `0.9524` | F1-Score: `0.9302`
  - Average Response Time: `1.584 ms`
- **Frontend Production Build (`npm run build`):** Passed cleanly in `8.34s`.

Full details in [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md).

---

## Screenshots

*(Screenshots directory ready at `screenshots/`. Add captured UI screenshots after launching the local servers and reviewing the pages in your browser.)*

---

## Documentation Index

- [Architecture Overview](docs/ARCHITECTURE.md)
- [NLP Pipeline & Math](docs/NLP_PIPELINE.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [Testing & Evaluation Report](docs/TESTING_REPORT.md)
- [Deployment Guide (Vercel & Render)](docs/DEPLOYMENT_GUIDE.md)
- [Project Report](docs/PROJECT_REPORT.md)
- [30+ Viva & Interview Questions](docs/VIVA_QUESTIONS.md)

---

## Limitations & Future Enhancements

- **Limitations:** Retrieval-only static FAQ base (no live flight tracking, real-time currency rates, or ticket booking); initial 208 seed FAQs are marked `pending` verification until an admin attaches verified sources; pure lexical TF-IDF cannot resolve unseen spelling typos without fuzzy matching.
- **Future Enhancements:** Multilingual FAQ support, dense semantic embeddings, grounded RAG, live travel advisories, spelling correction, and PWA offline support.
