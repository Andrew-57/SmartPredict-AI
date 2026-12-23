"""Shared pytest fixtures for SmartPredict AI backend tests."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import Settings
from app.main import create_app


@pytest.fixture
def test_settings(tmp_path: Path) -> Settings:
    """Create isolated test settings pointing at real artifacts/data with a temp SQLite DB."""
    return Settings(
        environment="test",
        cors_origins=["http://localhost:5173"],
        max_batch_size=5,
        max_request_body_bytes=65536,
        data_path=str(BACKEND_ROOT / "data" / "student_data.csv"),
        model_dir=str(BACKEND_ROOT / "artifacts"),
        enable_history=True,
        history_db_path=str(tmp_path / "test_history.db"),
        history_retention_days=90,
        history_max_records=50,
    )


@pytest.fixture
def client(test_settings: Settings):
    """TestClient with lifespan initialized."""
    app = create_app(custom_settings=test_settings)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def valid_student_payload() -> dict:
    return {
        "study_hours": 5.5,
        "attendance_pct": 88.0,
        "previous_score": 78.0,
        "assignment_completion": 90.0,
        "sleep_hours": 7.5,
        "participation": 7.5,
        "previous_performance": 8,
    }
