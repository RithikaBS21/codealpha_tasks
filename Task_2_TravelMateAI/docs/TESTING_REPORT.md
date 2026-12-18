# TravelMate AI — Testing & NLP Evaluation Report

## 1. Testing Environment

- **OS:** Windows 11 (`win32`)
- **Python:** `3.14.6` (`pytest 9.1.1`, `scikit-learn 1.9.1`, `nltk 3.9.1`, `fastapi 0.141.1`, `SQLAlchemy 2.0.52`)
- **Node.js / Frontend:** `Node v24.19.0`, `npm 11.17.0`, `Vite 6.4.6`, `React 19`, `Tailwind CSS 3.4.17`

---

## 2. Automated Backend Tests (Pytest)

Command executed:
```powershell
python -m pytest -p no:faulthandler -p no:cov -v
```
*(Note: `-p no:faulthandler -p no:cov` was used on Windows Python 3.14 alongside preloading `numpy`/`sklearn` in `tests/conftest.py` to prevent a Windows OpenMP `vcomp140.dll` initialization conflict with pytest's faulthandler/greenlet collection.)*

**Result:** **14 passed, 0 failed** (14.31s)

| Suite | Tests Covered | Outcome |
| :--- | :--- | :--- |
| `tests/test_nlp.py` | Normalization, lemmatization, negation preservation (`not`, `without`, `cannot`), abbreviation/synonym expansion, empty/OOV zero-vector handling, exact & alternative matching, formulation deduplication, unrelated rejection, dynamic index rebuild | 8/8 Passed |
| `tests/test_api.py` | `/health`, `/api/faqs` pagination & filters, `/api/categories`, chat validation (empty & >500 chars), unsupported non-English script detection, Privacy Mode DB isolation, analytics & feedback persistence, admin auth (`401`/`503`), FAQ CRUD index rebuild & duplicate rejection (`409`) | 6/6 Passed |

---

## 3. NLP Evaluation & Threshold Tuning (`scripts/evaluate_nlp.py`)

To avoid test leakage, `backend/data/evaluation_dataset.json` was kept strictly separate from `backend/data/faqs.json` (`question` and `alternative_questions`).

### Metric Definitions
- **Top-1 Retrieval Accuracy:** Fraction of supported travel queries where the top non-fallback FAQ ID equals `expected_faq_id`.
- **Top-3 Retrieval Accuracy:** Fraction of supported travel queries where `expected_faq_id` appears in the top 3 non-fallback candidates.
- **Precision (Supported vs Unsupported):** $TP / (TP + FP)$, where $TP$ = supported query not falling back and $FP$ = unsupported query not falling back.
- **Recall:** $TP / (TP + FN)$, where $FN$ = supported query erroneously rejected as fallback.
- **F1-Score:** $2 \times \frac{\text{Precision} \times \text{Recall}}{\text{Precision} + \text{Recall}}$.
- **Fallback Rate:** Fraction of all queries returning `fallback = True`.

### Validation Split Threshold Sweep (14 Validation Queries)
| Threshold | Precision | Recall | F1-Score | Top-1 Accuracy | Fallback Rate |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `0.25` | `1.0000` | `1.0000` | `1.0000` | `0.8182` | `0.2143` |
| `0.30` | `1.0000` | `0.9091` | `0.9524` | `0.7273` | `0.2857` |
| `0.35` | `1.0000` | `0.8182` | `0.9000` | `0.7273` | `0.3571` |
| `0.40` | `1.0000` | `0.7273` | `0.8421` | `0.6364` | `0.4286` |
| `0.45` | `1.0000` | `0.7273` | `0.8421` | `0.6364` | `0.4286` |

Selected threshold from validation sweep: **`0.25`** (the runtime default in `.env.example` remains `0.35` as the conservative starting threshold, configurable via `SIMILARITY_MODERATE_THRESHOLD`).

### Held-Out Test Set Results (28 Queries: 21 Supported, 7 Unsupported)
- **Top-1 Retrieval Accuracy:** `0.8571` (18 / 21)
- **Top-3 Retrieval Accuracy:** `0.9048` (19 / 21)
- **Precision:** `0.9091`
- **Recall:** `0.9524`
- **F1-Score:** `0.9302`
- **Fallback Rate:** `0.2143`
- **Average Response Time:** `1.584 ms`
- **Confusion Matrix:** `TP=20, FP=2, FN=1, TN=5`

### Observed Failure Analysis (5 Cases)
1. *Typo (`"Schengen visaa"`):* Matched `FAQ029` but scored `0.1981` (< `0.25`) because `"visaa"` is out-of-vocabulary without spell correction (`FN`).
2. *Cross-topic paraphrase (`"miss the first flight of a return booking"`):* Ranked `FAQ061` (hotel no-show, `0.346`) above `FAQ142` (flight no-show) due to shared `"miss"` + `"booking"` tokens.
3. *Ambiguous short query (`"Passport and visa rules"`):* Returned `FAQ051` (`0.4166`) instead of `FAQ118` due to generic breadth.
4. *Out-of-domain live rate (`"live USD to INR exchange rate today"`):* Scored `0.3014` against `FAQ177` because `USD`/`INR` exist in currency FAQs, illustrating lexical similarity's inability to detect real-time intent without intent classification.
5. *Out-of-domain flight booking (`"Book me a cheap flight from Delhi to Mumbai tomorrow"`):* Scored `0.3617` against `FAQ021` due to `"flight"`/`"book"` vocabulary overlap.

---

## 4. Frontend Build & Live Server Verification

- **Production Build (`npm run build`):** Succeeded in `8.34s`, transforming `2039` modules and producing code-split `dist/` bundles (`index-DqMVSNuP.js`, `AdminDashboardPage`, `AboutPage`, `AdminLoginPage`).
- **Live HTTP Verification:** Started Uvicorn (`127.0.0.1:8000`) and Vite (`127.0.0.1:5173`); verified `/health` (`208` FAQs, `832` formulations, `4363` vocabulary terms, `nlp_ready: true`), `/api/chat` (`FAQ027`, score `1.0`, `high`), and frontend HTTP `200`.
- **Interactive Browser Verification Limitation:** Automated Chrome DevTools browser inspection could not connect because Chrome remote debugging (`DevToolsActivePort`) was not active on the host machine; interactive click-through in a live Chrome window remains to be manually verified by the user.
