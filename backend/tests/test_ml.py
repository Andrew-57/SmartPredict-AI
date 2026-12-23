"""Machine learning pipeline, data quality, serialization, and evaluation tests."""

from __future__ import annotations

from pathlib import Path

import pandas as pd
import pytest

from app.core.constants import CLASS_LABELS, FEATURE_ORDER, TARGET_COLUMN
from app.ml.generate_dataset import generate_synthetic_dataset, save_synthetic_dataset
from app.ml.predictor import ModelPredictor
from app.ml.preprocessing import clean_and_validate_dataset, load_raw_dataset
from app.ml.train import train_and_save_artifacts

BACKEND_ROOT = Path(__file__).resolve().parents[1]


def test_load_existing_dataset_and_feature_consistency() -> None:
    data_path = BACKEND_ROOT / "data" / "student_data.csv"
    df = load_raw_dataset(data_path)
    assert list(df.columns) == FEATURE_ORDER + [TARGET_COLUMN]
    clean_df, report = clean_and_validate_dataset(df)
    assert report.clean_rows >= 1000
    assert set(clean_df[TARGET_COLUMN].unique()) == set(CLASS_LABELS)


def test_load_missing_dataset_raises(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        load_raw_dataset(tmp_path / "does_not_exist.csv")


def test_cleaning_removes_missing_invalid_and_duplicate_rows() -> None:
    base = generate_synthetic_dataset(n_samples=120, seed=7)
    dirty = base.copy()

    # Duplicate one valid row
    dirty = pd.concat([dirty, dirty.iloc[[0]]], ignore_index=True)

    # Cast to object so intentionally corrupt string/float entries can be stored cleanly
    dirty = dirty.astype(object)

    # Add invalid rows: missing value, bad type, non-int previous_performance, out-of-range, bad target
    dirty.loc[len(dirty)] = [None, 80.0, 75.0, 80.0, 7.0, 6.0, 7, "Good"]
    dirty.loc[len(dirty)] = ["abc", 80.0, 75.0, 80.0, 7.0, 6.0, 7, "Good"]
    dirty.loc[len(dirty)] = [5.0, 80.0, 75.0, 80.0, 7.0, 6.0, 7.4, "Good"]
    dirty.loc[len(dirty)] = [5.0, 125.0, 75.0, 80.0, 7.0, 6.0, 7, "Good"]
    dirty.loc[len(dirty)] = [5.0, 80.0, 75.0, 80.0, 7.0, 6.0, 7, "Unknown Band"]

    clean_df, report = clean_and_validate_dataset(dirty)
    assert report.raw_rows == len(base) + 6
    assert report.rows_dropped_missing == 1
    assert report.rows_dropped_invalid_target == 1
    assert report.rows_dropped_invalid_type == 2
    assert report.rows_dropped_invalid_range == 1
    assert report.duplicates_removed == 1
    assert report.clean_rows == len(clean_df) == len(base)


def test_training_pipeline_serialization_and_reload(tmp_path: Path) -> None:
    data_path = tmp_path / "mini_student_data.csv"
    artifacts_dir = tmp_path / "artifacts"
    save_synthetic_dataset(output_path=data_path, n_samples=260, seed=123)

    result = train_and_save_artifacts(
        data_path=data_path,
        artifacts_dir=artifacts_dir,
        seed=123,
        model_version="test-1.0",
    )

    metrics = result["metrics"]
    assert metrics["selected_model_key"] in {"decision_tree", "logistic_regression"}
    assert len(metrics["selected_metrics"]["confusion_matrix"]["matrix"]) == 4
    assert all(len(row) == 4 for row in metrics["selected_metrics"]["confusion_matrix"]["matrix"])
    assert 0.0 <= metrics["selected_metrics"]["test_accuracy"] <= 1.0
    assert 0.0 <= metrics["selected_metrics"]["test_f1_macro"] <= 1.0

    # Reload via ModelPredictor and verify consistent inference
    predictor_a = ModelPredictor(artifacts_dir)
    predictor_a.load()
    predictor_b = ModelPredictor(artifacts_dir)
    predictor_b.load()

    assert predictor_a.is_loaded and predictor_b.is_loaded
    sample = [
        {
            "study_hours": 6.0,
            "attendance_pct": 90.0,
            "previous_score": 82.0,
            "assignment_completion": 88.0,
            "sleep_hours": 7.5,
            "participation": 8.0,
            "previous_performance": 8,
        }
    ]
    out_a = predictor_a.predict_records(sample)[0]
    out_b = predictor_b.predict_records(sample)[0]
    assert out_a == out_b
    assert out_a["prediction"] in CLASS_LABELS
    assert 0.0 <= out_a["confidence"] <= 1.0
