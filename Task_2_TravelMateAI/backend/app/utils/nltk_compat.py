"""
NLTK compatibility and local resource path registration for TravelMate AI.

Ensures `backend/nltk_data` is on `nltk.data.path` and handles environments
where the optional `regex` C-extension cannot be loaded due to host policies.
"""

from __future__ import annotations

import re
import sys
import types
from pathlib import Path

LOCAL_NLTK_DATA = Path(__file__).resolve().parent.parent.parent / "nltk_data"


def get_nltk():
    """Return the `nltk` module with local data path registered."""
    if "nltk" not in sys.modules:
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

    local_str = str(LOCAL_NLTK_DATA)
    if LOCAL_NLTK_DATA.exists() and local_str not in nltk.data.path:
        nltk.data.path.insert(0, local_str)

    return nltk
