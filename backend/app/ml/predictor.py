"""Safe model artifact loader and inference wrapper."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from app.core.constants import CLASS_LABELS, FEATURE_ORDER
from app.ml.train import (
    FEATURE_CONFIG_FILENAME,
    LABEL_MAPPING_FILENAME,
    METADATA_FILENAME,
    METRICS_FILENAME,
    MODEL_FILENAME,
)

logger = logging.getLogger(__name__)


class ModelNotReadyError(RuntimeError):
    """Raised when the trained model artifacts cannot be loaded or are unavailable."""


class ModelPredictor:
    """Loads trusted server-side ML artifacts and performs validated inference."""

    def __init__(self, artifacts_dir: Path) -> None:
        self.artifacts_dir = artifacts_dir.resolve()
        self.model: Any | None = None
        self.metadata: dict[str, Any] = {}
        self.metrics: dict[str, Any] = {}
        self.label_mapping: dict[str, Any] = {}
        self.feature_config: dict[str, Any] = {}
        self.load_error: str | None = None

    @property
    def is_loaded(self) -> bool:
        return self.model is not None

    def load(self) -> None:
        """Load the model pipeline and companion JSON metadata strictly from artifacts_dir."""
        model_path = (self.artifacts_dir / MODEL_FILENAME).resolve()
        # Prevent path escape outside the configured artifacts directory
        if model_path.parent != self.artifacts_dir:
            self.load_error = "Configured model path failed directory containment check."
            self.model = None
            return

        required_files = [
            model_path,
            self.artifacts_dir / LABEL_MAPPING_FILENAME,
            self.artifacts_dir / FEATURE_CONFIG_FILENAME,
            self.artifacts_dir / METRICS_FILENAME,
            self.artifacts_dir / METADATA_FILENAME,
        ]
        missing = [p.name for p in required_files if not p.is_file()]
        if missing:
            self.load_error = f"Missing model artifacts: {', '.join(missing)}"
            self.model = None
            logger.error("Model failed to load: %s", self.load_error)
            return

        try:
            label_mapping = json.loads(
                (self.artifacts_dir / LABEL_MAPPING_FILENAME).read_text(encoding="utf-8")
            )
            feature_config = json.loads(
                (self.artifacts_dir / FEATURE_CONFIG_FILENAME).read_text(encoding="utf-8")
            )
            metrics = json.loads(
                (self.artifacts_dir / METRICS_FILENAME).read_text(encoding="utf-8")
            )
            metadata = json.loads(
                (self.artifacts_dir / METADATA_FILENAME).read_text(encoding="utf-8")
            )
            model = joblib.load(model_path)

            if feature_config.get("feature_order") != FEATURE_ORDER:
                raise ValueError("Saved feature_order does not match application feature schema.")
            if label_mapping.get("classes") != CLASS_LABELS:
                raise ValueError("Saved class labels do not match application label schema.")
            if not hasattr(model, "predict"):
                raise ValueError("Loaded artifact does not expose a predict() interface.")

            self.model = model
            self.label_mapping = label_mapping
            self.feature_config = feature_config
            self.metrics = metrics
            self.metadata = metadata
            self.load_error = None
            logger.info(
                "Loaded model '%s' v%s",
                metadata.get("model_name"),
                metadata.get("model_version"),
            )
        except Exception as exc:
            self.model = None
            self.load_error = f"Failed to load trained model artifacts ({type(exc).__name__})."
            logger.exception("Error loading model artifacts from %s", self.artifacts_dir)

    def predict_records(self, records: list[dict[str, float | int]]) -> list[dict[str, Any]]:
        """Run inference on one or more validated feature dictionaries."""
        if not self.is_loaded or self.model is None:
            raise ModelNotReadyError("Trained model is not currently loaded.")

        if not records:
            return []

        id_to_label: dict[int, str] = {
            int(k): v for k, v in self.label_mapping["id_to_label"].items()
        }
        classes_ordered: list[str] = self.label_mapping["classes"]

        frame = pd.DataFrame(
            [{name: row[name] for name in FEATURE_ORDER} for row in records],
            columns=FEATURE_ORDER,
        )

        raw_preds = self.model.predict(frame)
        supports_proba = hasattr(self.model, "predict_proba")
        probabilities_matrix = self.model.predict_proba(frame) if supports_proba else None
        model_classes = getattr(self.model, "classes_", None)

        results: list[dict[str, Any]] = []
        for idx, pred_id_raw in enumerate(raw_preds):
            pred_id = int(pred_id_raw)
            predicted_label = id_to_label[pred_id]

            class_probs: dict[str, float] = {label: 0.0 for label in classes_ordered}
            if probabilities_matrix is not None and model_classes is not None:
                row_probs = probabilities_matrix[idx]
                for cls_idx, cls_id in enumerate(model_classes):
                    label = id_to_label[int(cls_id)]
                    class_probs[label] = round(float(row_probs[cls_idx]), 4)
                confidence = class_probs[predicted_label]
            else:
                confidence = 1.0
                class_probs[predicted_label] = 1.0

            results.append(
                {
                    "prediction": predicted_label,
                    "confidence": confidence,
                    "class_probabilities": class_probs,
                    "supports_probabilities": supports_proba,
                }
            )
        return results

    def get_feature_importance(self) -> dict[str, Any]:
        """Return feature importance details for the selected model."""
        if not self.is_loaded:
            raise ModelNotReadyError("Trained model is not currently loaded.")
        return self.metrics["selected_metrics"]["feature_importance"]
