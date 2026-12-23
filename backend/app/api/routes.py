"""FastAPI REST API route definitions for SmartPredict AI."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request, status

from app.core.constants import (
    CONFIDENCE_DISCLAIMER,
    FEATURE_ORDER,
    FEATURE_SPECS,
    SYNTHETIC_DATA_DISCLAIMER,
)
from app.ml.predictor import ModelNotReadyError
from app.schemas.prediction import (
    BatchPredictionItemResult,
    BatchPredictionRequest,
    BatchPredictionResponse,
    HealthResponse,
    HistoryListResponse,
    ModelInfoResponse,
    PredictionResponse,
    RootStatusResponse,
    StudentFeaturesInput,
)
from app.services.recommendations import build_feature_highlights, generate_recommendations

router = APIRouter()


@router.get("/", response_model=RootStatusResponse, tags=["Status"])
async def read_root(request: Request) -> RootStatusResponse:
    """API welcome and service status."""
    settings = request.app.state.settings
    return RootStatusResponse(
        name=settings.app_name,
        version=settings.app_version,
        status="running",
        docs_url="/docs",
        message="Welcome to SmartPredict AI – Student Performance Predictor API.",
    )


@router.get("/health", response_model=HealthResponse, tags=["Status"])
async def health_check(request: Request) -> HealthResponse:
    """Return backend health, dataset readiness, and model availability."""
    settings = request.app.state.settings
    predictor = request.app.state.predictor
    analytics = request.app.state.analytics
    model_loaded = predictor.is_loaded
    dataset_loaded = analytics.is_loaded

    return HealthResponse(
        status="ok" if model_loaded and dataset_loaded else "degraded",
        environment=settings.environment,
        model_loaded=model_loaded,
        model_name=predictor.metadata.get("model_name") if model_loaded else None,
        model_version=predictor.metadata.get("model_version") if model_loaded else None,
        dataset_loaded=dataset_loaded,
        history_enabled=bool(settings.enable_history),
        message=(
            "Backend and trained ML model are ready."
            if model_loaded
            else "Backend is running, but the trained ML model is unavailable."
        ),
    )


@router.get("/model-info", response_model=ModelInfoResponse, tags=["Model"])
async def get_model_info(request: Request) -> ModelInfoResponse:
    """Return active model metadata, ordered feature configuration, and classes."""
    predictor = request.app.state.predictor
    if not predictor.is_loaded:
        raise ModelNotReadyError("Trained model is not available.")

    meta = predictor.metadata
    features_list = [FEATURE_SPECS[name] for name in FEATURE_ORDER]

    return ModelInfoResponse(
        model_name=meta["model_name"],
        model_key=meta["model_key"],
        model_version=meta["model_version"],
        trained_at=meta["trained_at"],
        features=features_list,
        feature_order=meta["feature_order"],
        classes=meta["classes"],
        uses_standard_scaler=meta["uses_standard_scaler"],
        supports_predict_proba=meta["supports_predict_proba"],
        train_samples=meta["train_samples"],
        test_samples=meta["test_samples"],
        total_clean_samples=meta["total_clean_samples"],
        cv_folds=meta["cv_folds"],
        dataset_provenance=meta["dataset_provenance"],
        environment=meta["environment"],
        disclaimer=meta.get("disclaimer", SYNTHETIC_DATA_DISCLAIMER),
    )


@router.post("/predict", response_model=PredictionResponse, tags=["Predictions"])
async def predict_performance(
    payload: StudentFeaturesInput,
    request: Request,
) -> PredictionResponse:
    """Validate 7 student inputs, run ML inference, and return tailored guidance."""
    predictor = request.app.state.predictor
    analytics = request.app.state.analytics
    history_store = request.app.state.history_store

    if not predictor.is_loaded:
        raise ModelNotReadyError("Trained model is not currently loaded.")

    result = predictor.predict_records([payload.model_dump()])[0]
    predicted_category = result["prediction"]
    confidence = result["confidence"]
    class_probs = result["class_probabilities"]

    rec_strings, rec_details = generate_recommendations(payload, predicted_category)
    dataset_means = analytics.dataset_means if analytics.is_loaded else None
    highlights = build_feature_highlights(payload, dataset_means)

    predicted_at = datetime.now(timezone.utc).isoformat()
    model_name = predictor.metadata["model_name"]
    model_version = predictor.metadata["model_version"]

    session_id = history_store.record_prediction(
        inputs=payload,
        prediction=predicted_category,
        confidence=confidence,
        class_probabilities=class_probs,
        model_name=model_name,
        model_version=model_version,
        predicted_at=predicted_at,
    )

    return PredictionResponse(
        prediction=predicted_category,
        confidence=confidence,
        confidence_pct=round(confidence * 100.0, 1),
        class_probabilities=class_probs,
        recommendations=rec_strings,
        recommendation_details=rec_details,
        input_summary=payload,
        feature_highlights=highlights,
        model_name=model_name,
        model_version=model_version,
        session_id=session_id,
        predicted_at=predicted_at,
        confidence_note=CONFIDENCE_DISCLAIMER,
        disclaimer=SYNTHETIC_DATA_DISCLAIMER,
    )


@router.post("/batch-predict", response_model=BatchPredictionResponse, tags=["Predictions"])
async def batch_predict_performance(
    payload: BatchPredictionRequest,
    request: Request,
) -> BatchPredictionResponse:
    """Predict performance categories for multiple validated student records."""
    settings = request.app.state.settings
    predictor = request.app.state.predictor

    if len(payload.records) > settings.max_batch_size:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Batch size {len(payload.records)} exceeds maximum allowed limit "
                f"of {settings.max_batch_size} records."
            ),
        )

    if not predictor.is_loaded:
        raise ModelNotReadyError("Trained model is not currently loaded.")

    raw_results = predictor.predict_records([item.model_dump() for item in payload.records])
    items: list[BatchPredictionItemResult] = []
    for idx, (student, pred) in enumerate(zip(payload.records, raw_results)):
        rec_strings, _ = generate_recommendations(student, pred["prediction"])
        items.append(
            BatchPredictionItemResult(
                index=idx,
                prediction=pred["prediction"],
                confidence=pred["confidence"],
                confidence_pct=round(pred["confidence"] * 100.0, 1),
                class_probabilities=pred["class_probabilities"],
                recommendations=rec_strings,
            )
        )

    return BatchPredictionResponse(
        count=len(items),
        model_name=predictor.metadata["model_name"],
        model_version=predictor.metadata["model_version"],
        results=items,
        confidence_note=CONFIDENCE_DISCLAIMER,
        disclaimer=SYNTHETIC_DATA_DISCLAIMER,
    )


@router.get("/analytics", tags=["Analytics"])
async def get_analytics(request: Request) -> dict[str, Any]:
    """Return aggregate dataset insights and saved model evaluation metrics."""
    analytics = request.app.state.analytics
    predictor = request.app.state.predictor
    model_metrics = predictor.metrics if predictor.is_loaded else None

    try:
        return analytics.get_analytics_payload(model_metrics=model_metrics)
    except RuntimeError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Dataset analytics are currently unavailable.",
        )


@router.get("/feature-importance", tags=["Analytics"])
async def get_feature_importance(request: Request) -> dict[str, Any]:
    """Return model-derived feature importance with non-causation notice."""
    predictor = request.app.state.predictor
    if not predictor.is_loaded:
        raise ModelNotReadyError("Trained model is not currently loaded.")

    return {
        "model_name": predictor.metadata["model_name"],
        "model_key": predictor.metadata["model_key"],
        "model_version": predictor.metadata["model_version"],
        **predictor.get_feature_importance(),
    }


@router.get("/predictions/history", response_model=HistoryListResponse, tags=["History"])
async def get_prediction_history(
    request: Request,
    limit: int = Query(default=20, ge=1, le=100),
) -> HistoryListResponse:
    """Return recent non-PII prediction sessions from local SQLite storage."""
    return request.app.state.history_store.list_history(limit=limit)


@router.delete("/predictions/history/{record_id}", tags=["History"])
async def delete_prediction_history_item(
    record_id: int,
    request: Request,
) -> dict[str, Any]:
    """Delete a single prediction session record."""
    if record_id < 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Record ID must be a positive integer.",
        )
    deleted = request.app.state.history_store.delete_record(record_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Prediction session record not found.",
        )
    return {"deleted": True, "id": record_id}


@router.delete("/predictions/history", tags=["History"])
async def clear_prediction_history(request: Request) -> dict[str, Any]:
    """Clear all stored prediction session records."""
    removed_count = request.app.state.history_store.clear_all()
    return {"deleted": True, "removed_count": removed_count}
