"""
NLTK-based text preprocessing pipeline for TravelMate AI.

Pipeline stages applied identically to stored FAQ questions and incoming queries:
1. Unicode normalization (NFKC) and lowercase conversion
2. Contraction expansion preserving negations (e.g., "don't" -> "do not")
3. Whitespace & punctuation cleaning while keeping numbers and travel codes
4. Tokenization using NLTK `word_tokenize`
5. Travel abbreviation and synonym normalization
6. Stopword removal while preserving negation words (no, not, without, never, etc.)
7. POS-aware WordNet lemmatization
"""

from __future__ import annotations

import re
import unicodedata
from functools import lru_cache
from typing import Dict, List, Set

from app.utils.nltk_compat import get_nltk

nltk = get_nltk()


class NLPResourceError(RuntimeError):
    """Raised when required NLTK corpora or tokenizers are not installed."""


# Preserve negation words that reverse travel question intent
NEGATION_WORDS: Set[str] = {
    "no",
    "not",
    "nor",
    "never",
    "without",
    "neither",
    "cannot",
}

# Travel abbreviations expanded before lemmatization
ABBREVIATION_MAP: Dict[str, str] = {
    "intl": "international",
    "int'l": "international",
    "dom": "domestic",
    "checkin": "check in",
    "checkout": "check out",
    "carryon": "cabin baggage",
    "evisa": "evisa visa",
    "voa": "visa arrival",
    "idp": "idp international driving permit",
    "oci": "oci overseas citizen india",
    "pnr": "pnr passenger name record",
    "pir": "pir property irregularity report",
    "ota": "ota online travel agency",
    "tcs": "tcs tax collected source",
    "lrs": "lrs liberalised remittance scheme",
    "dcc": "dcc dynamic currency conversion",
    "steb": "steb security tamper evident bag",
    "rac": "rac reservation cancellation",
    "wl": "waitlisted",
    "esim": "esim electronic sim",
    "wifi": "wi fi",
    "meds": "medicine",
    "docs": "document",
    "info": "information",
    "pics": "photo",
    "hrs": "hour",
    "hr": "hour",
    "mins": "minute",
    "min": "minute",
    "kg": "kg kilogram",
    "kgs": "kg kilogram",
    "ml": "ml",
    "usd": "usd dollar",
    "eur": "eur euro",
    "gbp": "gbp pound",
    "inr": "inr rupee",
}

# Conservative travel synonym normalization to improve lexical overlap
SYNONYM_MAP: Dict[str, str] = {
    "luggage": "baggage",
    "suitcase": "baggage",
    "suitcases": "baggage",
    "bag": "baggage",
    "bags": "baggage",
    "handbag": "cabin baggage",
    "abroad": "international",
    "overseas": "international",
    "foreign": "international",
    "aeroplane": "flight",
    "airplane": "flight",
    "plane": "flight",
    "airlines": "airline",
    "airfare": "flight fare",
    "cab": "taxi",
    "cabs": "taxi",
    "medication": "medicine",
    "medications": "medicine",
    "travelling": "travel",
    "traveling": "travel",
    "traveller": "traveller",
    "traveler": "traveller",
    "travellers": "traveller",
    "travelers": "traveller",
    "cancelled": "cancel",
    "cancelling": "cancel",
    "canceled": "cancel",
    "canceling": "cancel",
    "cancellation": "cancel",
    "accommodation": "hotel",
    "accommodations": "hotel",
    "stay": "hotel",
    "stays": "hotel",
    "lost": "lose",
    "stolen": "steal",
    "missed": "miss",
    "delayed": "delay",
    "expired": "expire",
    "damaged": "damage",
    "allowed": "allow",
    "permitted": "allow",
    "required": "require",
    "needed": "need",
}

# Contractions expanded prior to tokenization to preserve negations
CONTRACTION_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bcan't\b", re.IGNORECASE), "cannot"),
    (re.compile(r"\bwon't\b", re.IGNORECASE), "will not"),
    (re.compile(r"\bshan't\b", re.IGNORECASE), "shall not"),
    (re.compile(r"\bain't\b", re.IGNORECASE), "is not"),
    (re.compile(r"\b([a-z]+)n't\b", re.IGNORECASE), r"\1 not"),
    (re.compile(r"\b([a-z]+)'re\b", re.IGNORECASE), r"\1 are"),
    (re.compile(r"\b([a-z]+)'ve\b", re.IGNORECASE), r"\1 have"),
    (re.compile(r"\b([a-z]+)'ll\b", re.IGNORECASE), r"\1 will"),
    (re.compile(r"\b([a-z]+)'d\b", re.IGNORECASE), r"\1 would"),
    (re.compile(r"\bi'm\b", re.IGNORECASE), "i am"),
]

NON_ALNUM_PATTERN = re.compile(r"[^a-z0-9\s]+")
WHITESPACE_PATTERN = re.compile(r"\s+")
UNIT_SPLIT_PATTERN = re.compile(r"(\d+)(ml|kg|kgs|hr|hrs|h)\b", re.IGNORECASE)


@lru_cache(maxsize=1)
def _get_nlp_tools():
    """Load and cache NLTK stopwords and WordNet lemmatizer once per process."""
    try:
        nltk.data.find("tokenizers/punkt_tab")
        nltk.data.find("corpora/stopwords")
        nltk.data.find("corpora/wordnet")
        nltk.data.find("taggers/averaged_perceptron_tagger_eng")
    except LookupError as exc:
        raise NLPResourceError(
            "Required NLTK resources are missing. Run `python scripts/setup_nltk.py` first."
        ) from exc

    from nltk.corpus import stopwords, wordnet
    from nltk.stem import WordNetLemmatizer
    from nltk.tokenize import word_tokenize

    stop_words = set(stopwords.words("english")) - NEGATION_WORDS
    lemmatizer = WordNetLemmatizer()
    return word_tokenize, nltk.pos_tag, lemmatizer, stop_words, wordnet


def _penn_to_wordnet_pos(tag: str, wordnet) -> str:
    """Map Penn Treebank POS tags to WordNet POS constants."""
    if tag.startswith("J"):
        return wordnet.ADJ
    if tag.startswith("V"):
        return wordnet.VERB
    if tag.startswith("R"):
        return wordnet.ADV
    return wordnet.NOUN


def normalize_text(text: str) -> str:
    """Apply Unicode normalization, lowercasing, contractions, and basic cleaning."""
    if not text:
        return ""

    cleaned = unicodedata.normalize("NFKC", text).lower()
    cleaned = cleaned.replace("e-visa", "evisa").replace("e-sim", "esim")
    cleaned = cleaned.replace("check-in", "check in").replace("check-out", "check out")
    cleaned = cleaned.replace("carry-on", "cabin baggage").replace("duty-free", "duty free")
    cleaned = cleaned.replace("wi-fi", "wifi")
    cleaned = UNIT_SPLIT_PATTERN.sub(r"\1 \2", cleaned)

    for pattern, replacement in CONTRACTION_PATTERNS:
        cleaned = pattern.sub(replacement, cleaned)

    cleaned = NON_ALNUM_PATTERN.sub(" ", cleaned)
    cleaned = WHITESPACE_PATTERN.sub(" ", cleaned).strip()
    return cleaned


def preprocess_tokens(text: str) -> List[str]:
    """Tokenize, expand abbreviations, remove non-negation stopwords, and lemmatize."""
    cleaned = normalize_text(text)
    if not cleaned:
        return []

    word_tokenize, pos_tag, lemmatizer, stop_words, wordnet = _get_nlp_tools()
    raw_tokens = word_tokenize(cleaned)

    # Expand abbreviations and synonyms before POS tagging / stopword removal
    expanded_tokens: List[str] = []
    for token in raw_tokens:
        if token in ABBREVIATION_MAP:
            expanded_tokens.extend(ABBREVIATION_MAP[token].split())
        elif token in SYNONYM_MAP:
            expanded_tokens.extend(SYNONYM_MAP[token].split())
        else:
            expanded_tokens.append(token)

    tagged_tokens = pos_tag(expanded_tokens)
    processed: List[str] = []

    for token, tag in tagged_tokens:
        if not token.isalnum():
            continue
        if token in stop_words:
            continue

        # Keep pure numbers (e.g. 100, 112, 911, 24) intact
        if token.isdigit():
            processed.append(token)
            continue

        wn_pos = _penn_to_wordnet_pos(tag, wordnet)
        lemma = lemmatizer.lemmatize(token, pos=wn_pos)
        # Apply synonym normalization again on the lemmatized form if applicable
        lemma = SYNONYM_MAP.get(lemma, lemma)
        for part in lemma.split():
            if part not in stop_words and len(part) >= 1:
                processed.append(part)

    return processed


def preprocess_text(text: str) -> str:
    """Return preprocessed normalized string ready for TF-IDF vectorization."""
    return " ".join(preprocess_tokens(text))


def verify_nlp_ready() -> bool:
    """Check whether all NLTK tools load cleanly."""
    _get_nlp_tools()
    return True
