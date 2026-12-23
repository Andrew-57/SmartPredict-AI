"""FastAPI endpoint, validation, recommendation, security, and failure-mode tests."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.constants import CLASS_LABELS, FEATURE_ORDER
from app.main import create_app
from app.schemas.prediction import StudentFeaturesInput
from app.services.recommendations import generate_recommendations


def test_root_endpoint(client: TestClient) -> None:
    response = client.get("/")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "running"
    assert "SmartPredict AI" in body["name"]
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"


def test_health_endpoint_ready(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["model_loaded"] is True
    assert body["dataset_loaded"] is True
    assert body["model_name"] in {"Logistic Regression", "Decision Tree Classifier"}


def test_model_info_endpoint(client: TestClient) -> None:
    response = client.get("/model-info")
    assert response.status_code == 200
    body = response.json()
    assert body["feature_order"] == FEATURE_ORDER
    assert body["classes"] == CLASS_LABELS
    assert body["supports_predict_proba"] is True
    assert body["dataset_provenance"]["is_synthetic"] is True
    assert len(body["features"]) == 7


def test_valid_prediction_and_confidence_range(
    client: TestClient, valid_student_payload: dict
) -> None:
    response = client.post("/predict", json=valid_student_payload)
    assert response.status_code == 200
    body = response.json()
    assert body["prediction"] in CLASS_LABELS
    assert 0.0 <= body["confidence"] <= 1.0
    assert 0.0 <= body["confidence_pct"] <= 100.0
    assert set(body["class_probabilities"].keys()) == set(CLASS_LABELS)
    prob_sum = sum(body["class_probabilities"].values())
    assert prob_sum == pytest.approx(1.0, abs=0.01)
    assert body["confidence"] == body["class_probabilities"][body["prediction"]]
    assert isinstance(body["recommendations"], list)
    assert len(body["recommendations"]) >= 1
    assert isinstance(body["recommendation_details"], list)
    assert len(body["feature_highlights"]) == 7
    assert body["session_id"] is not None


def test_missing_feature_rejected(client: TestClient, valid_student_payload: dict) -> None:
    payload = dict(valid_student_payload)
    payload.pop("sleep_hours")
    response = client.post("/predict", json=payload)
    assert response.status_code == 422
    body = response.json()
    assert body["error"] == "validation_error"
    assert any("sleep_hours" in err["field"] for err in body["details"])


@pytest.mark.parametrize(
    "field,bad_value",
    [
        ("study_hours", -1),
        ("study_hours", 12.5),
        ("study_hours", "five"),
        ("study_hours", True),
        ("attendance_pct", -0.1),
        ("attendance_pct", 101),
        ("previous_score", 105),
        ("assignment_completion", -5),
        ("sleep_hours", 14),
        ("participation", 0.5),
        ("participation", 10.5),
        ("previous_performance", 0),
        ("previous_performance", 11),
        ("previous_performance", 7.5),
        ("previous_performance", False),
    ],
)
def test_invalid_feature_values_rejected(
    client: TestClient,
    valid_student_payload: dict,
    field: str,
    bad_value,
) -> None:
    payload = dict(valid_student_payload)
    payload[field] = bad_value
    response = client.post("/predict", json=payload)
    assert response.status_code == 422
    body = response.json()
    assert body["error"] == "validation_error"


def test_extra_field_forbidden(client: TestClient, valid_student_payload: dict) -> None:
    payload = dict(valid_student_payload)
    payload["student_name"] = "Should Not Be Accepted"
    response = client.post("/predict", json=payload)
    assert response.status_code == 422


def test_batch_prediction_valid_and_limits(
    client: TestClient, valid_student_payload: dict
) -> None:
    low_student = {
        "study_hours": 1.0,
        "attendance_pct": 52.0,
        "previous_score": 40.0,
        "assignment_completion": 45.0,
        "sleep_hours": 5.0,
        "participation": 2.5,
        "previous_performance": 3,
    }
    response = client.post("/batch-predict", json={"records": [valid_student_payload, low_student]})
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2
    assert len(body["results"]) == 2
    assert body["results"][0]["prediction"] != body["results"][1]["prediction"]
    assert body["results"][0]["recommendations"] != body["results"][1]["recommendations"]

    # Empty batch rejected
    empty_resp = client.post("/batch-predict", json={"records": []})
    assert empty_resp.status_code == 422

    # Over configured max_batch_size (5 in test_settings)
    too_many = client.post(
        "/batch-predict",
        json={"records": [valid_student_payload for _ in range(6)]},
    )
    assert too_many.status_code == 400


def test_personalized_recommendations_differ() -> None:
    struggling = StudentFeaturesInput(
        study_hours=1.5,
        attendance_pct=65.0,
        previous_score=50.0,
        assignment_completion=60.0,
        sleep_hours=5.0,
        participation=3.0,
        previous_performance=3,
    )
    strong = StudentFeaturesInput(
        study_hours=6.5,
        attendance_pct=96.0,
        previous_score=91.0,
        assignment_completion=98.0,
        sleep_hours=7.5,
        participation=8.5,
        previous_performance=9,
    )
    overloaded = StudentFeaturesInput(
        study_hours=10.5,
        attendance_pct=92.0,
        previous_score=82.0,
        assignment_completion=95.0,
        sleep_hours=5.0,
        participation=7.5,
        previous_performance=8,
    )

    rec_low, details_low = generate_recommendations(struggling, "Needs Improvement")
    rec_high, details_high = generate_recommendations(strong, "Excellent")
    _, details_overload = generate_recommendations(overloaded, "Good")

    assert rec_low != rec_high
    assert any(item.priority == "high" for item in details_low)
    assert all(item.priority == "maintain" for item in details_high)
    assert any("recovery" in item.title.lower() for item in details_overload)


def test_analytics_and_feature_importance(client: TestClient) -> None:
    analytics_resp = client.get("/analytics")
    assert analytics_resp.status_code == 200
    analytics = analytics_resp.json()
    assert analytics["total_records"] > 0
    assert analytics["synthetic_dataset"] is True
    assert len(analytics["category_distribution"]) == 4
    assert len(analytics["study_hours_vs_performance"]) == 6
    assert len(analytics["attendance_vs_performance"]) == 5
    assert len(analytics["previous_score_distribution"]) == 10
    assert analytics["model_evaluation"] is not None

    fi_resp = client.get("/feature-importance")
    assert fi_resp.status_code == 200
    fi = fi_resp.json()
    assert fi["supported"] is True
    assert len(fi["features"]) == 7
    assert "causation" in fi["disclaimer"].lower()


def test_history_persistence_and_deletion(
    client: TestClient, valid_student_payload: dict
) -> None:
    empty = client.get("/predictions/history")
    assert empty.status_code == 200
    assert empty.json()["total_sessions"] == 0

    pred1 = client.post("/predict", json=valid_student_payload).json()
    pred2 = client.post("/predict", json={**valid_student_payload, "study_hours": 1.0}).json()

    listed = client.get("/predictions/history?limit=10")
    assert listed.status_code == 200
    data = listed.json()
    assert data["total_sessions"] == 2
    assert len(data["records"]) == 2

    del_one = client.delete(f"/predictions/history/{pred1['session_id']}")
    assert del_one.status_code == 200
    assert del_one.json()["deleted"] is True

    del_missing = client.delete(f"/predictions/history/{pred1['session_id']}")
    assert del_missing.status_code == 404

    del_all = client.delete("/predictions/history")
    assert del_all.status_code == 200
    assert del_all.json()["removed_count"] == 1
    assert pred2["session_id"] is not None

    after = client.get("/predictions/history")
    assert after.json()["total_sessions"] == 0


def test_model_loading_failure_returns_503(
    tmp_path: Path, valid_student_payload: dict
) -> None:
    empty_artifacts = tmp_path / "missing_artifacts"
    empty_artifacts.mkdir()

    broken_settings = Settings(
        environment="production",
        cors_origins=["https://smartpredict.example"],
        data_path=str(Path(__file__).resolve().parents[1] / "data" / "student_data.csv"),
        model_dir=str(empty_artifacts),
        enable_history=False,
    )
    app = create_app(custom_settings=broken_settings)
    with TestClient(app) as broken_client:
        health = broken_client.get("/health")
        assert health.status_code == 200
        assert health.json()["status"] == "degraded"
        assert health.json()["model_loaded"] is False

        pred = broken_client.post("/predict", json=valid_student_payload)
        assert pred.status_code == 503
        assert pred.json()["error"] == "model_unavailable"
        assert "traceback" not in pred.text.lower()

        info = broken_client.get("/model-info")
        assert info.status_code == 503

        fi = broken_client.get("/feature-importance")
        assert fi.status_code == 503


def test_payload_too_large_rejected(client: TestClient) -> None:
    oversized = {"records": [{"note": "x" * 70000}]}
    response = client.post("/batch-predict", json=oversized)
    assert response.status_code == 413


def test_cors_restricts_unknown_origin(client: TestClient) -> None:
    allowed = client.options(
        "/predict",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"

    blocked = client.options(
        "/predict",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert blocked.headers.get("access-control-allow-origin") is None


def test_api_prefix_routing_without_duplication(
    tmp_path: Path, valid_student_payload: dict
) -> None:
    prefixed_settings = Settings(
        environment="production",
        api_prefix="/api",
        cors_origins=["https://smartpredict-ai.vercel.app"],
        data_path=str(Path(__file__).resolve().parents[1] / "data" / "student_data.csv"),
        model_dir=str(Path(__file__).resolve().parents[1] / "artifacts"),
        enable_history=True,
        history_db_path=str(tmp_path / "prefixed.db"),
    )
    app = create_app(custom_settings=prefixed_settings)
    with TestClient(app) as prefixed_client:
        health = prefixed_client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        pred = prefixed_client.post("/api/predict", json=valid_student_payload)
        assert pred.status_code == 200
        assert pred.json()["prediction"] in CLASS_LABELS

        # Ensure no accidental /api/api double-prefix routes exist
        assert prefixed_client.get("/api/api/health").status_code == 404


def test_postgres_url_detection_and_normalization(tmp_path: Path) -> None:
    from app.services.history_store import HistoryStore

    store_pg = HistoryStore(
        db_path=tmp_path / "unused.db",
        database_url="postgres://user:pass@host.example/db",
    )
    assert store_pg.use_postgres is True
    assert store_pg.database_url == "postgresql://user:pass@host.example/db"

    store_sqlite = HistoryStore(db_path=tmp_path / "local.db", database_url=None)
    assert store_sqlite.use_postgres is False
    assert store_sqlite.database_url is None
