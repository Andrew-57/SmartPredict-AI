"""Dataset-driven aggregate analytics and chart payload builder."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from app.core.constants import (
    CLASS_LABELS,
    FEATURE_ORDER,
    FEATURE_SPECS,
    SYNTHETIC_DATA_DISCLAIMER,
    TARGET_COLUMN,
)
from app.ml.preprocessing import DataQualityReport, clean_and_validate_dataset, load_raw_dataset

logger = logging.getLogger(__name__)


class AnalyticsService:
    """Computes cached, real dataset aggregates for GET /analytics and highlights."""

    def __init__(self, data_path: Path) -> None:
        self.data_path = data_path
        self._cached_mtime: float | None = None
        self._clean_df: pd.DataFrame | None = None
        self._quality_report: DataQualityReport | None = None
        self._cached_payload: dict[str, Any] | None = None
        self._dataset_means: dict[str, float] = {}
        self.load_error: str | None = None

    @property
    def is_loaded(self) -> bool:
        return self._clean_df is not None

    @property
    def dataset_means(self) -> dict[str, float]:
        return dict(self._dataset_means)

    def load(self) -> None:
        try:
            if not self.data_path.is_file():
                self.load_error = "Dataset file is unavailable."
                self._clean_df = None
                self._cached_payload = None
                return

            mtime = self.data_path.stat().st_mtime
            if self._cached_mtime == mtime and self._cached_payload is not None:
                return

            raw_df = load_raw_dataset(self.data_path)
            clean_df, report = clean_and_validate_dataset(raw_df)
            self._clean_df = clean_df
            self._quality_report = report
            self._dataset_means = {
                col: float(clean_df[col].mean()) for col in FEATURE_ORDER
            }
            self._cached_payload = self._build_dataset_analytics(clean_df, report)
            self._cached_mtime = mtime
            self.load_error = None
            logger.info("Analytics cache built from %d clean records.", len(clean_df))
        except Exception as exc:
            self._clean_df = None
            self._cached_payload = None
            self.load_error = f"Failed to load dataset analytics ({type(exc).__name__})."
            logger.exception("Failed to build analytics cache.")

    def get_analytics_payload(self, model_metrics: dict[str, Any] | None = None) -> dict[str, Any]:
        self.load()
        if self._cached_payload is None:
            raise RuntimeError("Dataset analytics are currently unavailable.")

        payload = dict(self._cached_payload)
        payload["model_evaluation"] = model_metrics if model_metrics else None
        payload["disclaimer"] = SYNTHETIC_DATA_DISCLAIMER
        return payload

    @staticmethod
    def _build_dataset_analytics(
        df: pd.DataFrame,
        report: DataQualityReport,
    ) -> dict[str, Any]:
        total = len(df)

        # 1. Performance category distribution
        counts = df[TARGET_COLUMN].value_counts().to_dict()
        category_distribution = [
            {
                "category": label,
                "count": int(counts.get(label, 0)),
                "percentage": round((int(counts.get(label, 0)) / total) * 100.0, 1),
            }
            for label in CLASS_LABELS
        ]

        # 2. Study Hours vs Performance (binned stacked counts + stratified scatter sample)
        study_bins = [0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 12.01]
        study_labels = ["0–2h", "2–4h", "4–6h", "6–8h", "8–10h", "10–12h"]
        study_series = pd.cut(
            df["study_hours"], bins=study_bins, labels=study_labels, right=False, include_lowest=True
        )
        study_vs_perf = []
        for band in study_labels:
            subset = df.loc[study_series == band]
            row: dict[str, Any] = {
                "band": band,
                "total": int(len(subset)),
                "avg_previous_score": round(float(subset["previous_score"].mean()), 1)
                if len(subset) > 0
                else 0.0,
            }
            for label in CLASS_LABELS:
                row[label] = int((subset[TARGET_COLUMN] == label).sum())
            study_vs_perf.append(row)

        # Stratified sample of up to 240 actual records for interactive scatter plot
        rng = np.random.default_rng(42)
        scatter_indices: list[int] = []
        per_class_cap = 60
        for label in CLASS_LABELS:
            idx = df.index[df[TARGET_COLUMN] == label].to_numpy()
            if len(idx) > per_class_cap:
                chosen = rng.choice(idx, size=per_class_cap, replace=False)
            else:
                chosen = idx
            scatter_indices.extend(chosen.tolist())

        scatter_df = df.loc[sorted(scatter_indices)]
        scatter_sample = [
            {
                "study_hours": float(r.study_hours),
                "attendance_pct": float(r.attendance_pct),
                "previous_score": float(r.previous_score),
                "assignment_completion": float(r.assignment_completion),
                "sleep_hours": float(r.sleep_hours),
                "participation": float(r.participation),
                "previous_performance": int(r.previous_performance),
                "category": str(r.performance_category),
            }
            for r in scatter_df.itertuples(index=False)
        ]

        # 3. Attendance vs Performance (binned)
        att_bins = [0.0, 50.0, 65.0, 75.0, 85.0, 100.01]
        att_labels = ["<50%", "50–64%", "65–74%", "75–84%", "85–100%"]
        att_series = pd.cut(
            df["attendance_pct"], bins=att_bins, labels=att_labels, right=False, include_lowest=True
        )
        attendance_vs_perf = []
        for band in att_labels:
            subset = df.loc[att_series == band]
            row = {
                "band": band,
                "total": int(len(subset)),
                "avg_previous_score": round(float(subset["previous_score"].mean()), 1)
                if len(subset) > 0
                else 0.0,
            }
            for label in CLASS_LABELS:
                row[label] = int((subset[TARGET_COLUMN] == label).sum())
            attendance_vs_perf.append(row)

        # 4. Previous Score histogram (10-point bands)
        score_bins = list(range(0, 101, 10))
        hist_counts, hist_edges = np.histogram(df["previous_score"], bins=score_bins)
        previous_score_distribution = [
            {
                "range": f"{int(hist_edges[i])}–{int(hist_edges[i + 1])}",
                "count": int(hist_counts[i]),
                "percentage": round((int(hist_counts[i]) / total) * 100.0, 1),
            }
            for i in range(len(hist_counts))
        ]

        # 5. Category averages for all 7 features
        category_averages = []
        for label in CLASS_LABELS:
            subset = df.loc[df[TARGET_COLUMN] == label]
            entry: dict[str, Any] = {"category": label, "count": int(len(subset))}
            for col in FEATURE_ORDER:
                entry[col] = round(float(subset[col].mean()), 2) if len(subset) > 0 else 0.0
            category_averages.append(entry)

        # 6. Feature summary stats
        feature_stats = [
            {
                "feature": col,
                "label": FEATURE_SPECS[col]["label"],
                "unit": FEATURE_SPECS[col]["unit"],
                **report.feature_distributions[col],
            }
            for col in FEATURE_ORDER
        ]

        return {
            "total_records": total,
            "synthetic_dataset": True,
            "overview": {
                "avg_study_hours": round(float(df["study_hours"].mean()), 2),
                "avg_attendance_pct": round(float(df["attendance_pct"].mean()), 1),
                "avg_previous_score": round(float(df["previous_score"].mean()), 1),
                "avg_assignment_completion": round(float(df["assignment_completion"].mean()), 1),
                "avg_sleep_hours": round(float(df["sleep_hours"].mean()), 2),
                "avg_participation": round(float(df["participation"].mean()), 2),
                "avg_previous_performance": round(float(df["previous_performance"].mean()), 2),
            },
            "category_distribution": category_distribution,
            "study_hours_vs_performance": study_vs_perf,
            "attendance_vs_performance": attendance_vs_perf,
            "previous_score_distribution": previous_score_distribution,
            "category_averages": category_averages,
            "feature_stats": feature_stats,
            "scatter_sample": scatter_sample,
            "dataset_quality": report.to_dict(),
        }
