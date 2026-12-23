"""Pydantic v2 request and response schemas with strict numeric validation."""

from __future__ import annotations

import math
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

PerformanceCategory = Literal[
    "Excellent",
    "Good",
    "Average",
    "Needs Improvement",
]


def _validate_real_number(value: Any, field_label: str) -> float:
    """Reject booleans, strings, None, NaN, and Infinity strictly."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{field_label} must be a valid number.")
    num = float(value)
    if not math.isfinite(num):
        raise ValueError(f"{field_label} must be a finite number.")
    return num


class StudentFeaturesInput(BaseModel):
    """Exact seven student parameters required for prediction."""

    model_config = ConfigDict(extra="forbid")

    study_hours: float = Field(
        ...,
        ge=0.0,
        le=12.0,
        allow_inf_nan=False,
        description="Average daily study hours (0 to 12).",
    )
    attendance_pct: float = Field(
        ...,
        ge=0.0,
        le=100.0,
        allow_inf_nan=False,
        description="Class attendance percentage (0 to 100).",
    )
    previous_score: float = Field(
        ...,
        ge=0.0,
        le=100.0,
        allow_inf_nan=False,
        description="Most recent assessment score (0 to 100).",
    )
    assignment_completion: float = Field(
        ...,
        ge=0.0,
        le=100.0,
        allow_inf_nan=False,
        description="Percentage of assignments completed on time (0 to 100).",
    )
    sleep_hours: float = Field(
        ...,
        ge=0.0,
        le=12.0,
        allow_inf_nan=False,
        description="Average nightly sleep hours (0 to 12).",
    )
    participation: float = Field(
        ...,
        ge=1.0,
        le=10.0,
        allow_inf_nan=False,
        description="Class participation rating (1 to 10).",
    )
    previous_performance: int = Field(
        ...,
        ge=1,
        le=10,
        description="Previous performance rating as an integer (1 to 10).",
    )

    @field_validator(
        "study_hours",
        "attendance_pct",
        "previous_score",
        "assignment_completion",
        "sleep_hours",
        "participation",
        mode="before",
    )
    @classmethod
    def check_float_fields(cls, value: Any, info) -> float:
        return _validate_real_number(value, info.field_name)

    @field_validator("previous_performance", mode="before")
    @classmethod
    def check_previous_performance_int(cls, value: Any) -> int:
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise ValueError("previous_performance must be a whole number between 1 and 10.")
        if isinstance(value, float):
            if not math.isfinite(value) or not value.is_integer():
                raise ValueError("previous_performance must be a whole integer between 1 and 10.")
            return int(value)
        return value


class BatchPredictionRequest(BaseModel):
    """Batch prediction payload containing multiple validated student records."""

    model_config = ConfigDict(extra="forbid")

    records: list[StudentFeaturesInput] = Field(
        ...,
        min_length=1,
        description="List of student feature objects to evaluate.",
    )


class RecommendationItem(BaseModel):
    """Structured actionable recommendation tied to a specific parameter."""

    feature: str
    label: str
    priority: Literal["high", "medium", "maintain"]
    title: str
    message: str
    current_value: float | int
    target_hint: str


class FeatureHighlight(BaseModel):
    """Input value compared against dataset average and reference target."""

    feature: str
    label: str
    value: float | int
    unit: str
    dataset_mean: float | None = None
    target_hint: str
    status: Literal["below_target", "on_target", "strong"]


class PredictionResponse(BaseModel):
    """Full response returned by POST /predict."""

    prediction: PerformanceCategory
    confidence: float = Field(..., ge=0.0, le=1.0)
    confidence_pct: float = Field(..., ge=0.0, le=100.0)
    class_probabilities: dict[str, float]
    recommendations: list[str]
    recommendation_details: list[RecommendationItem]
    input_summary: StudentFeaturesInput
    feature_highlights: list[FeatureHighlight]
    model_name: str
    model_version: str
    session_id: int | None = None
    predicted_at: str
    confidence_note: str
    disclaimer: str


class BatchPredictionItemResult(BaseModel):
    """Single item result inside POST /batch-predict."""

    index: int
    prediction: PerformanceCategory
    confidence: float = Field(..., ge=0.0, le=1.0)
    confidence_pct: float = Field(..., ge=0.0, le=100.0)
    class_probabilities: dict[str, float]
    recommendations: list[str]


class BatchPredictionResponse(BaseModel):
    """Aggregate response for POST /batch-predict."""

    count: int
    model_name: str
    model_version: str
    results: list[BatchPredictionItemResult]
    confidence_note: str
    disclaimer: str


class RootStatusResponse(BaseModel):
    """Welcome status returned by GET /."""

    name: str
    version: str
    status: str
    docs_url: str
    message: str


class HealthResponse(BaseModel):
    """Health check response returned by GET /health."""

    status: Literal["ok", "degraded"]
    environment: str
    model_loaded: bool
    model_name: str | None = None
    model_version: str | None = None
    dataset_loaded: bool
    history_enabled: bool
    message: str


class ModelInfoResponse(BaseModel):
    """Model metadata and feature configuration returned by GET /model-info."""

    model_name: str
    model_key: str
    model_version: str
    trained_at: str
    features: list[dict[str, Any]]
    feature_order: list[str]
    classes: list[str]
    uses_standard_scaler: bool
    supports_predict_proba: bool
    train_samples: int
    test_samples: int
    total_clean_samples: int
    cv_folds: int
    dataset_provenance: dict[str, Any]
    environment: dict[str, str]
    disclaimer: str


class HistoryRecord(BaseModel):
    """Stored non-PII prediction session record."""

    id: int
    created_at: str
    inputs: StudentFeaturesInput
    prediction: PerformanceCategory
    confidence: float
    confidence_pct: float
    class_probabilities: dict[str, float]
    model_name: str
    model_version: str


class HistoryListResponse(BaseModel):
    """Paginated/recent session history response with retention metadata."""

    enabled: bool
    total_sessions: int
    category_counts: dict[str, int]
    retention_days: int
    max_records: int
    records: list[HistoryRecord]
    privacy_note: str
