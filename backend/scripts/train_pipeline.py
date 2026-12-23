"""CLI script to generate the synthetic dataset and train SmartPredict AI models."""

from __future__ import annotations

import logging
import sys
from pathlib import Path

# Allow running directly as `python scripts/train_pipeline.py` from backend/
BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings
from app.ml.generate_dataset import DEFAULT_NUM_SAMPLES, DEFAULT_SEED, save_synthetic_dataset
from app.ml.train import train_and_save_artifacts


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    settings = get_settings()
    data_path = settings.resolved_data_path
    artifacts_dir = settings.resolved_model_dir

    save_synthetic_dataset(
        output_path=data_path,
        n_samples=DEFAULT_NUM_SAMPLES,
        seed=DEFAULT_SEED,
    )
    result = train_and_save_artifacts(
        data_path=data_path,
        artifacts_dir=artifacts_dir,
        seed=DEFAULT_SEED,
        model_version=settings.app_version,
    )

    metrics = result["metrics"]
    print("\n=== SmartPredict AI Training Summary ===")
    print(f"Clean rows: {result['quality_report'].clean_rows}")
    print(f"Class distribution: {result['quality_report'].class_distribution}")
    print(f"Selected model: {metrics['selected_model_name']}")
    print(f"Selection reason: {metrics['selection_reason']}")
    for key, m in metrics["models"].items():
        print(
            f"  - {m['name']} ({key}): "
            f"CV F1={m['cv_f1_macro_mean']:.4f} (+/- {m['cv_f1_macro_std']:.4f}), "
            f"Test Acc={m['test_accuracy']:.4f}, "
            f"Test Precision={m['test_precision_macro']:.4f}, "
            f"Test Recall={m['test_recall_macro']:.4f}, "
            f"Test F1={m['test_f1_macro']:.4f}"
        )


if __name__ == "__main__":
    main()
