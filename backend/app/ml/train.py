"""Reproducible ML training, evaluation, comparison, and artifact serialization."""

from __future__ import annotations

import json
import logging
import platform
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier

from app.core.constants import (
    CLASS_LABELS,
    FEATURE_IMPORTANCE_DISCLAIMER,
    FEATURE_ORDER,
    FEATURE_SPECS,
    ID_TO_LABEL,
    LABEL_TO_ID,
    SYNTHETIC_DATA_DISCLAIMER,
    TARGET_COLUMN,
)
from app.ml.generate_dataset import CATEGORY_THRESHOLDS, INDEX_WEIGHTS, NOISE_STD
from app.ml.preprocessing import DataQualityReport, clean_and_validate_dataset, load_raw_dataset

logger = logging.getLogger(__name__)

MODEL_FILENAME = "smartpredict_model.joblib"
LABEL_MAPPING_FILENAME = "label_mapping.json"
FEATURE_CONFIG_FILENAME = "feature_config.json"
METRICS_FILENAME = "metrics.json"
METADATA_FILENAME = "metadata.json"

RANDOM_SEED = 42
TEST_SIZE = 0.20
CV_FOLDS = 5


def _extract_feature_importance(pipeline: Pipeline) -> dict[str, Any]:
    """Extract normalized feature importance when supported by the fitted pipeline."""
    estimator = pipeline.named_steps["classifier"]

    if hasattr(estimator, "feature_importances_"):
        raw = np.asarray(estimator.feature_importances_, dtype=float)
        total = raw.sum()
        normalized = raw / total if total > 0 else np.zeros_like(raw)
        items = [
            {
                "feature": name,
                "label": FEATURE_SPECS[name]["label"],
                "importance": round(float(score), 4),
            }
            for name, score in zip(FEATURE_ORDER, normalized)
        ]
        items.sort(key=lambda item: item["importance"], reverse=True)
        return {
            "supported": True,
            "method": "gini_or_entropy_impurity_decrease",
            "method_label": "Decision Tree Impurity Importance",
            "disclaimer": FEATURE_IMPORTANCE_DISCLAIMER,
            "features": items,
        }

    if hasattr(estimator, "coef_"):
        # LogisticRegression sits behind StandardScaler so coefficients are unit-variance scaled
        raw = np.mean(np.abs(np.asarray(estimator.coef_, dtype=float)), axis=0)
        total = raw.sum()
        normalized = raw / total if total > 0 else np.zeros_like(raw)
        items = [
            {
                "feature": name,
                "label": FEATURE_SPECS[name]["label"],
                "importance": round(float(score), 4),
            }
            for name, score in zip(FEATURE_ORDER, normalized)
        ]
        items.sort(key=lambda item: item["importance"], reverse=True)
        return {
            "supported": True,
            "method": "mean_abs_standardized_coefficient",
            "method_label": "Mean Absolute Standardized Coefficient (normalized)",
            "disclaimer": FEATURE_IMPORTANCE_DISCLAIMER,
            "features": items,
        }

    return {
        "supported": False,
        "method": "unavailable",
        "method_label": "Not supported by estimator",
        "disclaimer": FEATURE_IMPORTANCE_DISCLAIMER,
        "features": [],
    }


def _evaluate_model(
    name: str,
    model_key: str,
    pipeline: Pipeline,
    best_params: dict[str, Any],
    cv_f1_macro_mean: float,
    cv_f1_macro_std: float,
    X_test: pd.DataFrame,
    y_test: np.ndarray,
) -> dict[str, Any]:
    """Evaluate a fitted pipeline once on the untouched holdout test set."""
    y_pred = pipeline.predict(X_test)
    labels_ordered = list(range(len(CLASS_LABELS)))

    cm = confusion_matrix(y_test, y_pred, labels=labels_ordered)
    report_dict = classification_report(
        y_test,
        y_pred,
        labels=labels_ordered,
        target_names=CLASS_LABELS,
        output_dict=True,
        zero_division=0,
    )

    per_class = {
        label: {
            "precision": round(float(report_dict[label]["precision"]), 4),
            "recall": round(float(report_dict[label]["recall"]), 4),
            "f1_score": round(float(report_dict[label]["f1-score"]), 4),
            "support": int(report_dict[label]["support"]),
        }
        for label in CLASS_LABELS
    }

    return {
        "key": model_key,
        "name": name,
        "best_params": best_params,
        "cv_f1_macro_mean": round(float(cv_f1_macro_mean), 4),
        "cv_f1_macro_std": round(float(cv_f1_macro_std), 4),
        "test_accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "test_precision_macro": round(
            float(precision_score(y_test, y_pred, average="macro", zero_division=0)), 4
        ),
        "test_recall_macro": round(
            float(recall_score(y_test, y_pred, average="macro", zero_division=0)), 4
        ),
        "test_f1_macro": round(
            float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4
        ),
        "test_precision_weighted": round(
            float(precision_score(y_test, y_pred, average="weighted", zero_division=0)), 4
        ),
        "test_recall_weighted": round(
            float(recall_score(y_test, y_pred, average="weighted", zero_division=0)), 4
        ),
        "test_f1_weighted": round(
            float(f1_score(y_test, y_pred, average="weighted", zero_division=0)), 4
        ),
        "confusion_matrix": {
            "labels": CLASS_LABELS,
            "matrix": cm.tolist(),
        },
        "classification_report": per_class,
        "feature_importance": _extract_feature_importance(pipeline),
        "uses_standard_scaler": "scaler" in pipeline.named_steps,
        "supports_predict_proba": hasattr(pipeline, "predict_proba"),
    }


def _train_and_select(
    clean_df: pd.DataFrame,
    seed: int = RANDOM_SEED,
    test_size: float = TEST_SIZE,
) -> tuple[str, Pipeline, dict[str, Any]]:
    """Train DecisionTreeClassifier and LogisticRegression, selecting via training CV only."""
    X = clean_df[FEATURE_ORDER].copy()
    y = clean_df[TARGET_COLUMN].map(LABEL_TO_ID).to_numpy(dtype=int)

    # Verify stratification is feasible (every class needs enough rows for split + CV)
    class_counts = np.bincount(y, minlength=len(CLASS_LABELS))
    can_stratify = bool(np.all(class_counts >= CV_FOLDS))
    stratify_target = y if can_stratify else None

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        random_state=seed,
        stratify=stratify_target,
    )

    cv = StratifiedKFold(
        n_splits=CV_FOLDS if can_stratify else max(2, int(np.min(class_counts[class_counts > 0]))),
        shuffle=True,
        random_state=seed,
    )

    # Candidate 1: Decision Tree Classifier
    dt_pipeline = Pipeline(
        steps=[
            ("classifier", DecisionTreeClassifier(random_state=seed)),
        ]
    )
    dt_grid = GridSearchCV(
        estimator=dt_pipeline,
        param_grid={
            "classifier__criterion": ["gini", "entropy"],
            "classifier__max_depth": [5, 6, 8, 10],
            "classifier__min_samples_leaf": [4, 8, 12],
        },
        scoring="f1_macro",
        cv=cv,
        n_jobs=-1,
        refit=True,
    )
    dt_grid.fit(X_train, y_train)
    dt_cv_std = float(dt_grid.cv_results_["std_test_score"][dt_grid.best_index_])

    dt_eval = _evaluate_model(
        name="Decision Tree Classifier",
        model_key="decision_tree",
        pipeline=dt_grid.best_estimator_,
        best_params=dt_grid.best_params_,
        cv_f1_macro_mean=float(dt_grid.best_score_),
        cv_f1_macro_std=dt_cv_std,
        X_test=X_test,
        y_test=y_test,
    )

    # Candidate 2: Logistic Regression with StandardScaler inside Pipeline (prevents leakage)
    lr_pipeline = Pipeline(
        steps=[
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(max_iter=1000, random_state=seed)),
        ]
    )
    lr_grid = GridSearchCV(
        estimator=lr_pipeline,
        param_grid={
            "classifier__alpha": [0.1, 0.2, 0.5, 1.0, 2.0, 10.0],
        },
        scoring="f1_macro",
        cv=cv,
        n_jobs=-1,
        refit=True,
    )
    lr_grid.fit(X_train, y_train)
    lr_cv_std = float(lr_grid.cv_results_["std_test_score"][lr_grid.best_index_])

    lr_eval = _evaluate_model(
        name="Logistic Regression",
        model_key="logistic_regression",
        pipeline=lr_grid.best_estimator_,
        best_params=lr_grid.best_params_,
        cv_f1_macro_mean=float(lr_grid.best_score_),
        cv_f1_macro_std=lr_cv_std,
        X_test=X_test,
        y_test=y_test,
    )

    # Select winning model strictly by training-set CV macro F1 (no test-set snooping)
    if lr_eval["cv_f1_macro_mean"] >= dt_eval["cv_f1_macro_mean"]:
        selected_key = "logistic_regression"
        selected_pipeline = lr_grid.best_estimator_
        selected_eval = lr_eval
        selection_reason = (
            f"Logistic Regression achieved higher {cv.n_splits}-fold cross-validated macro F1 "
            f"on the training split ({lr_eval['cv_f1_macro_mean']:.4f} vs "
            f"{dt_eval['cv_f1_macro_mean']:.4f} for Decision Tree Classifier)."
        )
    else:
        selected_key = "decision_tree"
        selected_pipeline = dt_grid.best_estimator_
        selected_eval = dt_eval
        selection_reason = (
            f"Decision Tree Classifier achieved higher {cv.n_splits}-fold cross-validated macro F1 "
            f"on the training split ({dt_eval['cv_f1_macro_mean']:.4f} vs "
            f"{lr_eval['cv_f1_macro_mean']:.4f} for Logistic Regression)."
        )

    summary = {
        "selected_model_key": selected_key,
        "selected_model_name": selected_eval["name"],
        "selection_metric": "cv_f1_macro_mean",
        "selection_reason": selection_reason,
        "cv_folds": int(cv.n_splits),
        "stratified_split": can_stratify,
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "test_size": test_size,
        "random_seed": seed,
        "models": {
            "decision_tree": dt_eval,
            "logistic_regression": lr_eval,
        },
        "selected_metrics": selected_eval,
    }
    return selected_key, selected_pipeline, summary


def train_and_save_artifacts(
    data_path: Path,
    artifacts_dir: Path,
    seed: int = RANDOM_SEED,
    test_size: float = TEST_SIZE,
    model_version: str = "1.0.0",
) -> dict[str, Any]:
    """Run full leak-free training pipeline and save model + metadata artifacts."""
    raw_df = load_raw_dataset(data_path)
    clean_df, quality_report = clean_and_validate_dataset(raw_df)

    logger.info(
        "Dataset validated: raw=%d clean=%d dropped_missing=%d dropped_invalid_type=%d "
        "dropped_invalid_range=%d duplicates=%d",
        quality_report.raw_rows,
        quality_report.clean_rows,
        quality_report.rows_dropped_missing,
        quality_report.rows_dropped_invalid_type,
        quality_report.rows_dropped_invalid_range,
        quality_report.duplicates_removed,
    )

    selected_key, selected_pipeline, eval_summary = _train_and_select(
        clean_df=clean_df,
        seed=seed,
        test_size=test_size,
    )

    artifacts_dir.mkdir(parents=True, exist_ok=True)
    trained_at = datetime.now(timezone.utc).isoformat()

    model_path = artifacts_dir / MODEL_FILENAME
    joblib.dump(selected_pipeline, model_path)

    label_mapping = {
        "target_column": TARGET_COLUMN,
        "classes": CLASS_LABELS,
        "label_to_id": LABEL_TO_ID,
        "id_to_label": {str(k): v for k, v in ID_TO_LABEL.items()},
    }
    (artifacts_dir / LABEL_MAPPING_FILENAME).write_text(
        json.dumps(label_mapping, indent=2), encoding="utf-8"
    )

    feature_config = {
        "feature_order": FEATURE_ORDER,
        "features": FEATURE_SPECS,
    }
    (artifacts_dir / FEATURE_CONFIG_FILENAME).write_text(
        json.dumps(feature_config, indent=2), encoding="utf-8"
    )

    metrics_payload = {
        **eval_summary,
        "dataset_quality": quality_report.to_dict(),
        "synthetic_dataset": True,
        "disclaimer": SYNTHETIC_DATA_DISCLAIMER,
    }
    (artifacts_dir / METRICS_FILENAME).write_text(
        json.dumps(metrics_payload, indent=2), encoding="utf-8"
    )

    metadata = {
        "model_name": eval_summary["selected_model_name"],
        "model_key": selected_key,
        "model_version": model_version,
        "trained_at": trained_at,
        "random_seed": seed,
        "test_size": test_size,
        "cv_folds": eval_summary["cv_folds"],
        "train_samples": eval_summary["train_samples"],
        "test_samples": eval_summary["test_samples"],
        "total_clean_samples": quality_report.clean_rows,
        "feature_order": FEATURE_ORDER,
        "classes": CLASS_LABELS,
        "uses_standard_scaler": eval_summary["selected_metrics"]["uses_standard_scaler"],
        "supports_predict_proba": eval_summary["selected_metrics"]["supports_predict_proba"],
        "dataset_provenance": {
            "source": "Synthetic educational dataset (generated programmatically)",
            "is_synthetic": True,
            "generator_seed": seed,
            "composite_index_weights": INDEX_WEIGHTS,
            "category_thresholds": CATEGORY_THRESHOLDS,
            "noise_std": NOISE_STD,
        },
        "environment": {
            "python": platform.python_version(),
            "scikit_learn": sklearn.__version__,
            "pandas": pd.__version__,
            "numpy": np.__version__,
            "joblib": joblib.__version__,
        },
        "disclaimer": SYNTHETIC_DATA_DISCLAIMER,
    }
    (artifacts_dir / METADATA_FILENAME).write_text(
        json.dumps(metadata, indent=2), encoding="utf-8"
    )

    logger.info(
        "Training complete. Selected=%s CV_F1=%.4f Test_Acc=%.4f Test_F1=%.4f",
        eval_summary["selected_model_name"],
        eval_summary["selected_metrics"]["cv_f1_macro_mean"],
        eval_summary["selected_metrics"]["test_accuracy"],
        eval_summary["selected_metrics"]["test_f1_macro"],
    )

    return {
        "metadata": metadata,
        "metrics": metrics_payload,
        "quality_report": quality_report,
    }
