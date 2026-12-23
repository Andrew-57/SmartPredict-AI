"""Dataset loading, validation, cleaning, and exploratory summary utilities."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from app.core.constants import CLASS_LABELS, FEATURE_ORDER, FEATURE_SPECS, TARGET_COLUMN


@dataclass
class DataQualityReport:
    """Audit report generated during dataset validation and cleaning."""

    raw_rows: int = 0
    missing_values_found: int = 0
    rows_dropped_missing: int = 0
    rows_dropped_invalid_type: int = 0
    rows_dropped_invalid_range: int = 0
    rows_dropped_invalid_target: int = 0
    duplicates_removed: int = 0
    clean_rows: int = 0
    feature_distributions: dict[str, dict[str, float]] = field(default_factory=dict)
    class_distribution: dict[str, int] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "raw_rows": self.raw_rows,
            "missing_values_found": self.missing_values_found,
            "rows_dropped_missing": self.rows_dropped_missing,
            "rows_dropped_invalid_type": self.rows_dropped_invalid_type,
            "rows_dropped_invalid_range": self.rows_dropped_invalid_range,
            "rows_dropped_invalid_target": self.rows_dropped_invalid_target,
            "duplicates_removed": self.duplicates_removed,
            "clean_rows": self.clean_rows,
            "feature_distributions": self.feature_distributions,
            "class_distribution": self.class_distribution,
        }


def load_raw_dataset(csv_path: Path) -> pd.DataFrame:
    """Load the CSV dataset and verify required columns exist."""
    if not csv_path.exists():
        raise FileNotFoundError(f"Dataset file not found: {csv_path}")

    df = pd.read_csv(csv_path)
    required_columns = set(FEATURE_ORDER) | {TARGET_COLUMN}
    missing_cols = sorted(required_columns - set(df.columns))
    if missing_cols:
        raise ValueError(f"Dataset is missing required columns: {', '.join(missing_cols)}")

    return df[FEATURE_ORDER + [TARGET_COLUMN]].copy()


def clean_and_validate_dataset(df: pd.DataFrame) -> tuple[pd.DataFrame, DataQualityReport]:
    """Validate schema, handle missing/invalid values, deduplicate, and profile data.

    Rows with missing target or feature values, non-numeric feature values, out-of-range
    values, or non-integer previous_performance values are removed rather than silently
    imputed or clamped, preventing distorted feature distributions and data leakage.
    """
    required_columns = FEATURE_ORDER + [TARGET_COLUMN]
    missing_cols = [col for col in required_columns if col not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing required columns: {', '.join(missing_cols)}")

    working = df[required_columns].copy()
    report = DataQualityReport(raw_rows=len(working))

    # Count missing values prior to dropping
    report.missing_values_found = int(working.isna().sum().sum())
    before_missing = len(working)
    working = working.dropna(subset=required_columns)
    report.rows_dropped_missing = before_missing - len(working)

    # Validate target category strings
    working[TARGET_COLUMN] = working[TARGET_COLUMN].astype(str).str.strip()
    valid_target_mask = working[TARGET_COLUMN].isin(CLASS_LABELS)
    report.rows_dropped_invalid_target = int((~valid_target_mask).sum())
    working = working.loc[valid_target_mask].copy()

    # Coerce features strictly to numeric and reject NaN/inf or unparseable strings
    numeric_mask = pd.Series(True, index=working.index)
    for col in FEATURE_ORDER:
        coerced = pd.to_numeric(working[col], errors="coerce")
        is_finite = coerced.notna() & np.isfinite(coerced.to_numpy(dtype=float, na_value=np.nan))
        if FEATURE_SPECS[col]["type"] == "int":
            is_whole = pd.Series(False, index=working.index)
            is_whole.loc[is_finite] = np.isclose(
                coerced.loc[is_finite].to_numpy(dtype=float),
                np.round(coerced.loc[is_finite].to_numpy(dtype=float)),
            )
            numeric_mask &= is_finite & is_whole
        else:
            numeric_mask &= is_finite
        working[col] = coerced

    report.rows_dropped_invalid_type = int((~numeric_mask).sum())
    working = working.loc[numeric_mask].copy()

    # Enforce strict documented domain bounds (never silently clip)
    range_mask = pd.Series(True, index=working.index)
    for col in FEATURE_ORDER:
        spec = FEATURE_SPECS[col]
        range_mask &= (working[col] >= spec["min"]) & (working[col] <= spec["max"])

    report.rows_dropped_invalid_range = int((~range_mask).sum())
    working = working.loc[range_mask].copy()

    # Remove exact duplicate records across features + target
    before_dupes = len(working)
    working = working.drop_duplicates().reset_index(drop=True)
    report.duplicates_removed = before_dupes - len(working)

    # Normalize column types
    for col in FEATURE_ORDER:
        if FEATURE_SPECS[col]["type"] == "int":
            working[col] = working[col].astype(int)
        else:
            working[col] = working[col].astype(float)

    report.clean_rows = len(working)
    if report.clean_rows == 0:
        raise ValueError("No valid records remained after dataset cleaning.")

    # Compute descriptive distributions for auditing & documentation
    for col in FEATURE_ORDER:
        series = working[col].astype(float)
        report.feature_distributions[col] = {
            "min": round(float(series.min()), 2),
            "max": round(float(series.max()), 2),
            "mean": round(float(series.mean()), 2),
            "std": round(float(series.std(ddof=1)) if len(series) > 1 else 0.0, 2),
            "median": round(float(series.median()), 2),
            "q25": round(float(series.quantile(0.25)), 2),
            "q75": round(float(series.quantile(0.75)), 2),
        }

    counts = working[TARGET_COLUMN].value_counts().to_dict()
    report.class_distribution = {label: int(counts.get(label, 0)) for label in CLASS_LABELS}

    return working, report
