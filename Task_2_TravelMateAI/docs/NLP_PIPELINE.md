# TravelMate AI — NLP Pipeline & Mathematical Methodology

## 1. Core Concepts (Beginner-Friendly Guide)

### What is NLP?
Natural Language Processing (NLP) is the branch of Artificial Intelligence that enables computers to clean, normalize, structure, and compare human language. In TravelMate AI, NLP converts free-form user questions (e.g., *"What documents do I need for travelling internationally?"*) into normalized lexical tokens that can be matched mathematically against stored FAQ formulations.

### Why is NLTK Used?
The **Natural Language Toolkit (NLTK)** provides battle-tested linguistic corpora and algorithms—specifically `punkt_tab` (tokenization), `stopwords` (common English filler words), `averaged_perceptron_tagger_eng` (Part-of-Speech tagging), and `wordnet` (WordNet lexical database for lemmatization).

### What is Tokenization?
Tokenization splits a sentence into individual word units (tokens). For example, `"What is a transit visa?"` becomes `["what", "is", "a", "transit", "visa"]` via `nltk.tokenize.word_tokenize`.

### What is Stopword Removal?
Stopword removal filters out high-frequency grammatical words (such as `the`, `is`, `are`, `for`, `of`, `do`, `i`) that carry little topic signal. **Crucial design choice in TravelMate AI:** negation words (`no`, `not`, `nor`, `never`, `without`, `neither`, `cannot`) are explicitly **removed from the stopword set** so questions like *"Can I travel without a transit visa?"* retain `"without"`.

### What is Lemmatization?
Lemmatization reduces inflected word forms to their dictionary root (*lemma*) using Part-of-Speech context via `WordNetLemmatizer` (`app/services/preprocessing.py`):
- `"documents"` (noun) → `"document"`
- `"travelling"` (verb/synonym) → `"travel"`
- `"cancelled"` (verb) → `"cancel"`

## 2. Step-by-Step Preprocessing Pipeline (`backend/app/services/preprocessing.py`)

Both stored FAQ questions and incoming user queries pass through the **exact same** `preprocess_tokens()` / `preprocess_text()` pipeline:

1. **Unicode Normalization & Lowercasing:** `unicodedata.normalize("NFKC", text).lower()`
2. **Compound & Contraction Expansion:** `can't` → `cannot`, `don't` → `do not`, `e-visa` → `evisa`, `check-in` → `check in`, `carry-on` → `cabin baggage`, `100ml` → `100 ml`
3. **Punctuation Cleaning:** Non-alphanumeric characters are replaced with spaces while preserving numbers (`100`, `112`, `911`, `24`) and travel codes (`PNR`, `OCI`, `IDP`, `UPI`, `eSIM`, `LRS`, `TCS`).
4. **Abbreviation & Synonym Normalization:** Expands `intl` → `international`, `docs` → `document`, `luggage`/`suitcase` → `baggage`, `abroad`/`overseas` → `international`, `cab` → `taxi`.
5. **POS Tagging, Stopword Filtering & Lemmatization:** Applies `nltk.pos_tag`, retains negations and digits, and lemmatizes using WordNet POS (`ADJ`, `VERB`, `ADV`, `NOUN`).

**Example Trace:**
- Input: `"What documents do I need for travelling internationally?"`
- Output: `"document need travel internationally"`

## 3. TF-IDF Vectorization (`backend/app/services/vectorizer.py`)

Scikit-learn's `TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, norm="l2")` converts text into numerical vectors over unigrams and bigrams:

$$\text{TF}(t, d) = 1 + \log(\text{count}(t, d)) \quad (\text{if } \text{count}(t, d) > 0)$$

$$\text{IDF}(t) = \log\left(\frac{1 + N}{1 + \text{df}(t)}\right) + 1$$

$$\text{TF-IDF}(t, d) = \text{TF}(t, d) \times \text{IDF}(t)$$

- **How TF & IDF contribute to matching:** TF emphasizes terms present in the query/question, while IDF down-weights common travel words (`travel`, `flight`) and amplifies discriminative terms (`digiyatra`, `transit`, `forex`, `schengen`, `steb`). Bigrams (`transit visa`, `cabin baggage`, `forex card`) preserve multi-word phrase meaning.
- **Caching & Atomic Rebuild:** The vectorizer is fitted **only** at startup or when an admin mutates FAQs (`FAQVectorIndex.build_index`). Incoming `/api/chat` requests call `transform()` on the cached vectorizer and sparse matrix.

## 4. Cosine Similarity & Thresholding (`backend/app/services/similarity.py`)

Given an L2-normalized query vector $A$ and FAQ formulation vector $B$:

$$\text{Cosine Similarity}(A, B) = \frac{A \cdot B}{\|A\| \times \|B\|}$$

1. **Deduplication:** Each FAQ indexes its primary question and alternative formulations. Scores are grouped by `faq_id`, keeping each FAQ's maximum score.
2. **OOV Coverage Guard:** For multi-word queries (`>= 3` content tokens) where fewer than 50% of tokens exist in the TF-IDF vocabulary, L2 normalization can artificially inflate a single shared generic word. TravelMate AI scales the score proportionally (`coverage / 0.5`) so unrelated queries with mostly out-of-vocabulary terms do not false-trigger.
3. **Zero-Vector Handling:** Empty, stopword-only, or 100% OOV queries produce zero vectors and safely return similarity `0.0` with `fallback = True`.
4. **Confidence Tiers & Thresholds:**
   - **High match (`>= 0.65`):** Strong lexical match.
   - **Moderate match (`0.35` to `< 0.65`):** Partial or paraphrased match; if top-2 candidates are within `0.05`, the response returns `ambiguous = True` with clarification options.
   - **Low match (`< 0.35`):** Rejected as unsupported; returns a safe fallback message without fabricating an answer.
   - *Note:* Similarity scores measure lexical overlap with FAQ text, **not** calibrated accuracy probabilities.

## 5. Limitations of Lexical Similarity

1. Pure TF-IDF does not capture deep semantic paraphrases with zero overlapping lemmas (e.g., *"Can my pet dog fly in the passenger seating area?"* vs *"in-cabin"* if neither synonym overlaps).
2. Unseen spelling typos (e.g., `visaa`) become out-of-vocabulary tokens without fuzzy edit-distance correction.
3. Very short or single-word queries carry higher ambiguity.
