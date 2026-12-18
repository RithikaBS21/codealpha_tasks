"""Pytest configuration ensuring backend app package is importable."""

import sys
from pathlib import Path

# Preload numpy/sklearn before SQLAlchemy/greenlet to avoid Windows OpenMP DLL init issues
import numpy  # noqa: F401
import sklearn  # noqa: F401

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
