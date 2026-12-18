"""
Setup script to download required NLTK corpora and models for TravelMate AI.

Run once after installing requirements:
    python scripts/setup_nltk.py
"""

from __future__ import annotations

import re
import sys
import types
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
LOCAL_NLTK_DATA = BACKEND_DIR / "nltk_data"


def _ensure_nltk():
    """Import nltk safely and register the local nltk_data directory."""
    try:
        import regex  # noqa: F401
    except ImportError:
        shim = types.ModuleType("regex")
        for attr in dir(re):
            setattr(shim, attr, getattr(re, attr))
        shim.DEFAULT_VERSION = 0
        shim.VERSION0 = 0
        shim.VERSION1 = 1
        sys.modules["regex"] = shim

    import nltk  # type: ignore

    LOCAL_NLTK_DATA.mkdir(parents=True, exist_ok=True)
    if str(LOCAL_NLTK_DATA) not in nltk.data.path:
        nltk.data.path.insert(0, str(LOCAL_NLTK_DATA))
    return nltk


nltk = _ensure_nltk()

REQUIRED_RESOURCES: list[tuple[str, str]] = [
    ("tokenizers/punkt_tab", "punkt_tab"),
    ("corpora/stopwords", "stopwords"),
    ("corpora/wordnet", "wordnet"),
    ("corpora/omw-1.4", "omw-1.4"),
    ("taggers/averaged_perceptron_tagger_eng", "averaged_perceptron_tagger_eng"),
]


def download_nltk_resources() -> bool:
    """Download all required NLTK packages into backend/nltk_data if missing."""
    all_ok = True
    for resource_path, package_name in REQUIRED_RESOURCES:
        try:
            nltk.data.find(resource_path)
            print(f"[OK] {package_name} available.")
        except LookupError:
            print(f"[DOWNLOADING] {package_name} -> {LOCAL_NLTK_DATA}...")
            success = nltk.download(package_name, download_dir=str(LOCAL_NLTK_DATA), quiet=False)
            if not success:
                print(f"[ERROR] Failed to download {package_name}.", file=sys.stderr)
                all_ok = False
            else:
                print(f"[OK] {package_name} installed.")
    return all_ok


if __name__ == "__main__":
    ok = download_nltk_resources()
    if ok:
        from nltk.corpus import stopwords
        from nltk.stem import WordNetLemmatizer
        from nltk.tokenize import word_tokenize

        tokens = word_tokenize("What documents do I need for travelling internationally?")
        lemmatizer = WordNetLemmatizer()
        lemmas = [lemmatizer.lemmatize(t.lower(), pos="v") for t in tokens]
        sw_count = len(stopwords.words("english"))
        print(f"[VERIFIED] Sample tokens={tokens}, lemmas={lemmas}, stopwords={sw_count}")
    sys.exit(0 if ok else 1)
