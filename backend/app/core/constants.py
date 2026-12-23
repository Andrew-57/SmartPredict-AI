"""Single source of truth for feature definitions, labels, and thresholds."""

from __future__ import annotations

from typing import Any

TARGET_COLUMN = "performance_category"

# Controlled ordinal label mapping (0 = lowest band, 3 = highest band)
CLASS_LABELS: list[str] = [
    "Needs Improvement",
    "Average",
    "Good",
    "Excellent",
]

LABEL_TO_ID: dict[str, int] = {label: idx for idx, label in enumerate(CLASS_LABELS)}
ID_TO_LABEL: dict[int, str] = {idx: label for idx, label in enumerate(CLASS_LABELS)}

FEATURE_SPECS: dict[str, dict[str, Any]] = {
    "study_hours": {
        "name": "study_hours",
        "label": "Study Hours",
        "unit": "hrs/day",
        "type": "float",
        "min": 0.0,
        "max": 12.0,
        "step": 0.5,
        "description": "Average daily focused study time outside scheduled classes.",
        "target_threshold": 4.0,
        "priority_threshold": 2.0,
    },
    "attendance_pct": {
        "name": "attendance_pct",
        "label": "Attendance",
        "unit": "%",
        "type": "float",
        "min": 0.0,
        "max": 100.0,
        "step": 1.0,
        "description": "Percentage of scheduled classes attended during the term.",
        "target_threshold": 85.0,
        "priority_threshold": 75.0,
    },
    "previous_score": {
        "name": "previous_score",
        "label": "Previous Score",
        "unit": "%",
        "type": "float",
        "min": 0.0,
        "max": 100.0,
        "step": 1.0,
        "description": "Score achieved in the most recent exam or overall assessment.",
        "target_threshold": 75.0,
        "priority_threshold": 60.0,
    },
    "assignment_completion": {
        "name": "assignment_completion",
        "label": "Assignment Completion",
        "unit": "%",
        "type": "float",
        "min": 0.0,
        "max": 100.0,
        "step": 1.0,
        "description": "Percentage of assigned coursework submitted on time.",
        "target_threshold": 85.0,
        "priority_threshold": 70.0,
    },
    "sleep_hours": {
        "name": "sleep_hours",
        "label": "Sleep Hours",
        "unit": "hrs/night",
        "type": "float",
        "min": 0.0,
        "max": 12.0,
        "step": 0.5,
        "description": "Average hours of sleep per night on typical study days.",
        "target_min": 7.0,
        "target_max": 9.0,
        "priority_min": 6.0,
        "priority_max": 10.0,
    },
    "participation": {
        "name": "participation",
        "label": "Class Participation",
        "unit": "/10",
        "type": "float",
        "min": 1.0,
        "max": 10.0,
        "step": 0.5,
        "description": "Self-rated or observed classroom engagement on a 1 to 10 scale.",
        "target_threshold": 7.0,
        "priority_threshold": 4.5,
    },
    "previous_performance": {
        "name": "previous_performance",
        "label": "Previous Performance",
        "unit": "/10",
        "type": "int",
        "min": 1,
        "max": 10,
        "step": 1,
        "description": "Overall prior academic standing rating from 1 (low) to 10 (strong).",
        "target_threshold": 7,
        "priority_threshold": 5,
    },
}

FEATURE_ORDER: list[str] = list(FEATURE_SPECS.keys())

SYNTHETIC_DATA_DISCLAIMER = (
    "Trained on a transparently documented synthetic educational dataset generated for "
    "portfolio and demonstration purposes. Evaluation metrics reflect performance on "
    "simulated data and do not establish real-world predictive validity. Predictions are "
    "estimates only and are not official academic evaluations."
)

CONFIDENCE_DISCLAIMER = (
    "Confidence reflects the model's estimated class probability (predict_proba) for the "
    "given inputs. It is not the same as overall model accuracy or certainty of an outcome."
)

FEATURE_IMPORTANCE_DISCLAIMER = (
    "Feature importance describes how strongly the trained model relied on each feature to "
    "separate classes in the training dataset. It reflects association within the model, "
    "not causation."
)
