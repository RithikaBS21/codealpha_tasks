"""
Evaluation script for TravelMate AI NLP retrieval and threshold tuning.

Computes real metrics on a held-out evaluation dataset (separate from indexed
alternative_questions to prevent test leakage):
- Top-1 retrieval accuracy (supported queries)
- Top-3 retrieval accuracy (supported queries)
- Supported vs Unsupported classification Precision, Recall, and F1-score
- Fallback rate
- Average response time (ms)

Usage:
    python scripts/evaluate_nlp.py
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path
from typing import Any, Dict, List

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.services.similarity import CosineSimilarityEngine
from app.services.vectorizer import FAQVectorIndex


def evaluate_split(
    engine: CosineSimilarityEngine,
    samples: List[Dict[str, Any]],
    threshold: float,
) -> Dict[str, Any]:
    """Run evaluation on a dataset split at a given moderate threshold."""
    engine.moderate_threshold = threshold

    supported_total = 0
    top1_hits = 0
    top3_hits = 0
    fallback_count = 0

    tp = 0  # Supported and not fallback
    fp = 0  # Unsupported but not fallback
    fn = 0  # Supported but fallback
    tn = 0  # Unsupported and fallback

    latencies_ms: List[float] = []
    failures: List[Dict[str, Any]] = []

    for item in samples:
        query = item["query"]
        expected_id = item["expected_faq_id"]
        is_supported = bool(item["supported"])

        t0 = time.perf_counter()
        ev = engine.search(query, top_k=3)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        latencies_ms.append(elapsed_ms)

        predicted_supported = not ev.fallback
        if ev.fallback:
            fallback_count += 1

        top_ids = [c.faq["id"] for c in ev.top_candidates]
        top1_id = top_ids[0] if top_ids else None
        top1_score = round(ev.best_match.similarity_score, 4) if ev.best_match else 0.0

        if is_supported:
            supported_total += 1
            if predicted_supported:
                tp += 1
            else:
                fn += 1

            if predicted_supported and top1_id == expected_id:
                top1_hits += 1
            if predicted_supported and expected_id in top_ids:
                top3_hits += 1

            if not predicted_supported or top1_id != expected_id:
                failures.append(
                    {
                        "type": item["type"],
                        "query": query,
                        "expected": expected_id,
                        "predicted": top1_id,
                        "score": top1_score,
                        "fallback": ev.fallback,
                    }
                )
        else:
            if predicted_supported:
                fp += 1
                failures.append(
                    {
                        "type": item["type"],
                        "query": query,
                        "expected": None,
                        "predicted": top1_id,
                        "score": top1_score,
                        "fallback": ev.fallback,
                    }
                )
            else:
                tn += 1

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0

    return {
        "threshold": threshold,
        "total_samples": len(samples),
        "supported_samples": supported_total,
        "unsupported_samples": len(samples) - supported_total,
        "top1_accuracy": round(top1_hits / supported_total, 4) if supported_total else 0.0,
        "top3_accuracy": round(top3_hits / supported_total, 4) if supported_total else 0.0,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1_score": round(f1, 4),
        "fallback_rate": round(fallback_count / len(samples), 4) if samples else 0.0,
        "avg_response_time_ms": round(sum(latencies_ms) / len(latencies_ms), 3) if latencies_ms else 0.0,
        "confusion": {"tp": tp, "fp": fp, "fn": fn, "tn": tn},
        "failures": failures,
    }


def main() -> None:
    faqs = json.loads((BACKEND_DIR / "data" / "faqs.json").read_text(encoding="utf-8"))
    eval_data = json.loads((BACKEND_DIR / "data" / "evaluation_dataset.json").read_text(encoding="utf-8"))

    index = FAQVectorIndex()
    index.build_index(faqs)
    engine = CosineSimilarityEngine(index, high_threshold=0.65, moderate_threshold=0.35)

    print("=== Validation Threshold Sweep (Tuning Set) ===")
    best_threshold = 0.35
    best_f1 = -1.0
    for cand_t in [0.25, 0.30, 0.35, 0.40, 0.45]:
        val_metrics = evaluate_split(engine, eval_data["validation"], threshold=cand_t)
        print(
            f"Threshold {cand_t:.2f} -> F1={val_metrics['f1_score']:.4f}, "
            f"Top1={val_metrics['top1_accuracy']:.4f}, "
            f"P={val_metrics['precision']:.4f}, R={val_metrics['recall']:.4f}, "
            f"Fallback={val_metrics['fallback_rate']:.4f}"
        )
        if val_metrics["f1_score"] > best_f1:
            best_f1 = val_metrics["f1_score"]
            best_threshold = cand_t

    print(f"\nSelected validation threshold: {best_threshold:.2f}")
    test_metrics = evaluate_split(engine, eval_data["test"], threshold=best_threshold)

    print("\n=== Held-Out Test Set Results ===")
    for key in [
        "total_samples",
        "supported_samples",
        "unsupported_samples",
        "top1_accuracy",
        "top3_accuracy",
        "precision",
        "recall",
        "f1_score",
        "fallback_rate",
        "avg_response_time_ms",
        "confusion",
    ]:
        print(f"  {key}: {test_metrics[key]}")

    print(f"\nMisclassified / Missed cases ({len(test_metrics['failures'])}):")
    for f in test_metrics["failures"]:
        print(f"  - {f}")


if __name__ == "__main__":
    main()
