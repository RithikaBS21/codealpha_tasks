# TravelMate AI — 30+ Technical Viva & Interview Questions and Answers

1. **What is TravelMate AI and what problem does it solve?**  
   TravelMate AI is an NLP-powered Travel FAQ Chatbot built for CodeAlpha Task 2. It enables travellers to ask natural-language questions (covering flights, visas, passports, forex, baggage, customs, and safety) and retrieves the most relevant answer from a curated SQLite knowledge base using TF-IDF and Cosine Similarity.

2. **Is TravelMate AI a generative AI chatbot?**  
   No. TravelMate AI is a **retrieval-based** FAQ chatbot. It does not generate new text or call external LLM APIs like OpenAI or Gemini; instead, it matches queries against curated, inspectable FAQs and returns a structured fallback when confidence is low.

3. **Why does TravelMate AI not require an external AI API key?**  
   All NLP preprocessing (NLTK), vectorization (`TfidfVectorizer`), and similarity scoring (`cosine_similarity`) run locally inside the Python backend using open-source scientific libraries.

4. **What is Natural Language Processing (NLP) in this project?**  
   NLP is the automated pipeline (`app/services/preprocessing.py`) that cleans, tokenizes, normalizes, removes non-essential stopwords from, and lemmatizes human questions so raw text can be represented mathematically.

5. **Why is NLTK used?**  
   NLTK provides reliable linguistic tools—`word_tokenize` (`punkt_tab`), English `stopwords`, POS tagging (`averaged_perceptron_tagger_eng`), and `WordNetLemmatizer` (`wordnet`)—without needing heavy neural models.

6. **What is tokenization?**  
   Tokenization splits raw text into discrete word/number units (`"What is a transit visa?"` → `["what", "is", "a", "transit", "visa", "?"]`) so individual words and bigrams can be cleaned and weighted.

7. **What is stopword removal, and how does TravelMate AI handle negations?**  
   Stopword removal drops common grammatical words (`the`, `is`, `of`, `for`) that add noise. TravelMate AI explicitly **removes negation words** (`no`, `not`, `nor`, `never`, `without`, `neither`, `cannot`) from the stopword list and expands contractions like `can't` → `cannot` so negations remain intact.

8. **What is lemmatization and how does it differ from stemming?**  
   Stemming crudely chops word endings (`studies` → `studi`), whereas lemmatization (`WordNetLemmatizer`) uses vocabulary and Part-of-Speech tags to map words to valid dictionary roots (`documents` → `document`, `travelling` → `travel`).

9. **Why is POS tagging used before lemmatization?**  
   `WordNetLemmatizer` defaults to noun mode unless given a POS tag. Mapping Penn Treebank tags (`V*` → `wordnet.VERB`, `J*` → `wordnet.ADJ`) allows verbs like `"cancelled"` or `"travelling"` to lemmatize accurately.

10. **Why must the exact same preprocessing pipeline be applied to both FAQ questions and user queries?**  
    If FAQs were lemmatized and lowercased while user queries were not, `"documents"` and `"document"` would map to different vocabulary columns and fail to match in TF-IDF space.

11. **What is TF-IDF (Term Frequency–Inverse Document Frequency)?**  
    TF-IDF weights each term by how often it occurs in a document (TF, sublinear `1 + log(tf)`) multiplied by how rare it is across all FAQ formulations (`IDF = log((1+N)/(1+df)) + 1`).

12. **Why does TF-IDF work well for Travel FAQ matching?**  
    Common words like `"travel"` or `"need"` get lower IDF weights, while rare domain keywords like `"digiyatra"`, `"schengen"`, `"steb"`, or `"forex"` receive high IDF weights and strongly steer retrieval to the right FAQ.

13. **Why did you use unigrams and bigrams (`ngram_range=(1, 2)`)?**  
    Unigrams match individual words while bigrams capture multi-word travel concepts like `"transit visa"`, `"cabin baggage"`, `"forex card"`, and `"green channel"`, reducing false matches from isolated words.

14. **How is the TF-IDF index optimized for low latency?**  
    `FAQVectorIndex` fits the vectorizer and transforms all 832 FAQ formulations **once** at startup (`app/main.py`) and caches the sparse L2-normalized CSR matrix in memory. Incoming `/api/chat` requests only transform the single query (~1.5 ms average).

15. **How does the system handle FAQ updates without downtime or race conditions?**  
    `FAQVectorIndex.build_index()` constructs a brand-new `VectorIndexSnapshot` first and swaps the reference under a `threading.RLock`, so concurrent `/api/chat` readers never observe a half-built matrix.

16. **How does Cosine Similarity work mathematically?**  
    Cosine similarity measures the cosine of the angle between query vector $A$ and FAQ vector $B$: $\frac{A \cdot B}{\|A\|\|B\|}$. Because Scikit-learn L2-normalizes TF-IDF rows ($\|A\|=\|B\|=1$), it simplifies to an efficient sparse dot product ranging from `0.0` to `1.0`.

17. **Why do you deduplicate matches across alternative formulations?**  
    Each FAQ has 1 primary question plus 2–3 alternative formulations in the matrix. Deduplicating by `faq_id` (taking each FAQ's maximum formulation score) ensures the top-3 related suggestions are distinct FAQs rather than duplicates of the same answer.

18. **How are zero-vector queries handled?**  
    If a query is empty, contains only stopwords, or consists solely of out-of-vocabulary words (`query_vector.nnz == 0`), `transform_query()` returns `None` and the engine safely returns similarity `0.0` and `fallback = True`.

19. **Why is an OOV coverage penalty used in `CosineSimilarityEngine`?**  
    When a multi-word out-of-domain query (e.g., `"Explain React useEffect dependency array"`) has 4 OOV words and 1 shared word (`explain`), L2 normalization ignores the 4 OOV words and inflates the 1 shared word's weight. Scaling scores when `< 50%` of query tokens are in-vocabulary prevents those false matches.

20. **Are cosine similarity scores calibrated accuracy probabilities?**  
    No. A score of `0.87` means high lexical vector alignment with stored FAQ phrasing—not an 87% guarantee of legal or factual correctness. The UI explicitly explains this distinction.

21. **How does TravelMate AI handle unknown or unrelated questions?**  
    Queries scoring below `similarity_moderate_threshold` return `fallback = True` with a helpful fallback message and suggested travel categories, never fabricating answers.

22. **How does TravelMate AI handle ambiguous queries?**  
    When a moderate-confidence match (`< 0.65`) has a runner-up FAQ within `ambiguity_margin` (`0.05`), `ambiguous = True` is set and `clarification_options` are returned so the user can choose the intended topic.

23. **What are the main limitations of lexical TF-IDF similarity?**  
    It cannot bridge completely unseen synonyms without shared lemmas, suffers on unseen spelling typos (`visaa`), and lacks conversational multi-turn memory.

24. **Why is FastAPI used over Flask for this backend?**  
    FastAPI provides native Pydantic v2 type validation, automatic OpenAPI/Swagger docs (`/docs`), clean dependency injection, and fast ASGI execution via Uvicorn.

25. **How is SQLite managed alongside `faqs.json`?**  
    `faqs.json` acts strictly as the initial seed on first launch (`init_database()`). Afterward, SQLite is the single source of truth so admin edits are never overwritten or out of sync.

26. **How does Privacy Mode work end-to-end?**  
    When toggled on in the frontend, `ChatContext` stops writing to `localStorage` and sends `privacy_mode: true` in `/api/chat` and `/api/feedback`. The backend skips writing `query_analytics`, `unanswered_questions`, `feedback`, and omits user query text from logs—while transparently noting that queries still travel to the backend for matching.

27. **How is the Admin Dashboard secured?**  
    Admin passwords are stored as salted `scrypt` hashes (`hashlib.scrypt` + `hmac.compare_digest`), authentication issues expiring HS256 JWT tokens (`PyJWT`), and if admin environment variables are missing, admin routes return `503` instead of staying open.

28. **How is frontend-backend communication structured?**  
    `frontend/src/services/api.js` wraps `fetch` with `AbortController` timeouts, `VITE_API_BASE_URL`, structured error extraction (`ApiError`), and Bearer auth headers for admin requests.

29. **How were similarity thresholds tuned without test leakage?**  
    Thresholds were swept on a separate validation split in `evaluation_dataset.json`, separate from `faqs.json` `alternative_questions` and separate from the held-out test split used for final metrics.

30. **What happens if a user's browser does not support Web Speech API?**  
    Voice buttons gracefully detect `SpeechRecognition` / `speechSynthesis` support (`src/utils/speech.js`), display clear messages if microphone permission is denied or unsupported, and keep text chat 100% operational.
