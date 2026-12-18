# TravelMate AI — Project Report

## 1. Executive Summary
**TravelMate AI** (*"Your Questions. Your Journey. One Assistant."*) is a full-stack NLP-powered Travel FAQ Chatbot developed for **Task 2 of the CodeAlpha Artificial Intelligence Internship**. The application answers natural-language travel queries across 16 travel categories (208 curated FAQs with 832 total indexed question formulations) using **NLTK**, **Scikit-learn TF-IDF Vectorization**, and **Cosine Similarity**, backed by **FastAPI** and **SQLite**, with a responsive **React + Tailwind CSS** user interface.

## 2. Implemented Capabilities
- **Curated Knowledge Base:** 208 FAQs across 16 categories covering Indian domestic/international travel (DigiYatra, DGCA, Air Sewa, Passport Seva, Tatkaal, IRCTC RAC/WL, RBI LRS/TCS, UPI Global, Indian Customs Atithi/Green-Red Channels, BCAS) and global travel topics. All initial seed FAQs transparently carry `verification_status: "pending"` (`source_url: null`, `last_verified: null`) until verified by an administrator.
- **NLP Pipeline:** Text normalization, negation-preserving contraction handling, travel abbreviation/synonym normalization, NLTK tokenization, stopword filtering, and POS-aware WordNet lemmatization (`app/services/preprocessing.py`).
- **TF-IDF & Cosine Similarity Engine:** Unigram + bigram TF-IDF matrix cached in memory (`app/services/vectorizer.py`), deduplicated cosine similarity ranking, OOV coverage dampening, ambiguity clarification options, and safe fallback handling (`app/services/similarity.py`).
- **Web Interface:** Home page with live DB stats, AI Assistant with sidebar/voice/feedback/TTS, Explore FAQs with debounced search & pagination, local Chat History with `.txt` export, About page with SVG architecture diagram, and JWT-protected Admin Dashboard with 5 Recharts visualizations and FAQ CRUD + JSON import/export.
- **Privacy Mode:** Disables browser `localStorage` chat persistence and prevents backend storage of analytics, unanswered questions, feedback, and message logs while transmitting the query to the backend solely for matching.

## 3. Known Limitations
1. **Static Knowledge Base:** Does not provide live flight tracking, real-time exchange rates, ticket booking, or official live visa verification.
2. **Lexical Similarity Constraints:** Unseen spelling typos or paraphrases with zero overlapping lemmas may fall back.
3. **English Only:** Non-English scripts are safely detected and declined with an informative English message.
4. **Pending Seed Verification:** Initial 208 FAQs await admin source verification (`verification_status: "pending"`).
5. **SQLite Persistence on Ephemeral Hosts:** Requires a persistent disk or PostgreSQL migration on platforms like Render free tier.

## 4. Future Enhancements (Planned, Not Implemented)
- Multilingual FAQ support and language detection
- Semantic sentence embeddings (e.g., dense vector retrieval)
- Retrieval-Augmented Generation (RAG) with grounded citations
- Live travel advisory and real-time flight status APIs
- Personalized travel recommendations and destination-specific packs
- Mobile application & offline Progressive Web App (PWA) FAQ bundle
- Spelling correction (edit-distance / phonetic matching) and fuzzy search
