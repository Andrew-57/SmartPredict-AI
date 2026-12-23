"""Dual-backend store (SQLite local, PostgreSQL production) for non-PII prediction history."""

from __future__ import annotations

import json
import logging
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from app.core.constants import CLASS_LABELS
from app.schemas.prediction import HistoryListResponse, HistoryRecord, StudentFeaturesInput

logger = logging.getLogger(__name__)

PRIVACY_NOTE = (
    "Stores only the 7 numeric input parameters, prediction result, probabilities, "
    "model version, and timestamp. No names, emails, or personally identifiable "
    "student information are collected or saved."
)


def _normalize_postgres_url(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql://" + url[len("postgres://") :]
    return url


class HistoryStore:
    """Parameterized SQLite/PostgreSQL storage with automatic retention and deletion support."""

    def __init__(
        self,
        db_path: Path,
        database_url: str | None = None,
        enabled: bool = True,
        retention_days: int = 90,
        max_records: int = 500,
    ) -> None:
        self.db_path = db_path
        raw_url = (database_url or "").strip()
        self.use_postgres = raw_url.startswith(("postgres://", "postgresql://"))
        self.database_url = _normalize_postgres_url(raw_url) if self.use_postgres else None
        self.enabled = enabled
        self.retention_days = retention_days
        self.max_records = max_records
        self._ready = False

    def _connect_pg(self):
        import psycopg  # Imported lazily so local SQLite dev works without psycopg installed
        from psycopg.rows import dict_row

        return psycopg.connect(self.database_url, row_factory=dict_row, connect_timeout=5)

    def initialize(self) -> None:
        if not self.enabled:
            logger.info("Prediction history storage is disabled by configuration.")
            return
        try:
            if self.use_postgres:
                with self._connect_pg() as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            CREATE TABLE IF NOT EXISTS prediction_sessions (
                                id SERIAL PRIMARY KEY,
                                created_at TEXT NOT NULL,
                                study_hours DOUBLE PRECISION NOT NULL,
                                attendance_pct DOUBLE PRECISION NOT NULL,
                                previous_score DOUBLE PRECISION NOT NULL,
                                assignment_completion DOUBLE PRECISION NOT NULL,
                                sleep_hours DOUBLE PRECISION NOT NULL,
                                participation DOUBLE PRECISION NOT NULL,
                                previous_performance INTEGER NOT NULL,
                                prediction TEXT NOT NULL,
                                confidence DOUBLE PRECISION NOT NULL,
                                class_probabilities_json TEXT NOT NULL,
                                model_name TEXT NOT NULL,
                                model_version TEXT NOT NULL
                            )
                            """
                        )
                        cur.execute(
                            "CREATE INDEX IF NOT EXISTS idx_prediction_sessions_created_at "
                            "ON prediction_sessions (created_at DESC)"
                        )
                        self._enforce_retention_pg(cur)
                    conn.commit()
                self._ready = True
                logger.info("Prediction history PostgreSQL store initialized.")
            else:
                self.db_path.parent.mkdir(parents=True, exist_ok=True)
                with sqlite3.connect(self.db_path, timeout=5.0) as conn:
                    conn.execute(
                        """
                        CREATE TABLE IF NOT EXISTS prediction_sessions (
                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                            created_at TEXT NOT NULL,
                            study_hours REAL NOT NULL,
                            attendance_pct REAL NOT NULL,
                            previous_score REAL NOT NULL,
                            assignment_completion REAL NOT NULL,
                            sleep_hours REAL NOT NULL,
                            participation REAL NOT NULL,
                            previous_performance INTEGER NOT NULL,
                            prediction TEXT NOT NULL,
                            confidence REAL NOT NULL,
                            class_probabilities_json TEXT NOT NULL,
                            model_name TEXT NOT NULL,
                            model_version TEXT NOT NULL
                        )
                        """
                    )
                    conn.execute(
                        "CREATE INDEX IF NOT EXISTS idx_prediction_sessions_created_at "
                        "ON prediction_sessions (created_at DESC)"
                    )
                    self._enforce_retention_sqlite(conn)
                    conn.commit()
                self._ready = True
                logger.info("Prediction history SQLite store initialized.")
        except Exception:
            self._ready = False
            logger.exception("Failed to initialize prediction history store.")

    def _enforce_retention_sqlite(self, conn: sqlite3.Connection) -> None:
        cutoff = (datetime.now(timezone.utc) - timedelta(days=self.retention_days)).isoformat()
        conn.execute("DELETE FROM prediction_sessions WHERE created_at < ?", (cutoff,))
        conn.execute(
            """
            DELETE FROM prediction_sessions
            WHERE id NOT IN (
                SELECT id FROM prediction_sessions
                ORDER BY created_at DESC, id DESC
                LIMIT ?
            )
            """,
            (self.max_records,),
        )

    def _enforce_retention_pg(self, cur: Any) -> None:
        cutoff = (datetime.now(timezone.utc) - timedelta(days=self.retention_days)).isoformat()
        cur.execute("DELETE FROM prediction_sessions WHERE created_at < %s", (cutoff,))
        cur.execute(
            """
            DELETE FROM prediction_sessions
            WHERE id NOT IN (
                SELECT id FROM prediction_sessions
                ORDER BY created_at DESC, id DESC
                LIMIT %s
            )
            """,
            (self.max_records,),
        )

    def record_prediction(
        self,
        inputs: StudentFeaturesInput,
        prediction: str,
        confidence: float,
        class_probabilities: dict[str, float],
        model_name: str,
        model_version: str,
        predicted_at: str,
    ) -> int | None:
        if not self.enabled or not self._ready:
            return None
        params = (
            predicted_at,
            inputs.study_hours,
            inputs.attendance_pct,
            inputs.previous_score,
            inputs.assignment_completion,
            inputs.sleep_hours,
            inputs.participation,
            inputs.previous_performance,
            prediction,
            confidence,
            json.dumps(class_probabilities),
            model_name,
            model_version,
        )
        try:
            if self.use_postgres:
                with self._connect_pg() as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            INSERT INTO prediction_sessions (
                                created_at, study_hours, attendance_pct, previous_score,
                                assignment_completion, sleep_hours, participation,
                                previous_performance, prediction, confidence,
                                class_probabilities_json, model_name, model_version
                            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                            RETURNING id
                            """,
                            params,
                        )
                        row = cur.fetchone()
                        self._enforce_retention_pg(cur)
                    conn.commit()
                    return int(row["id"]) if row else None
            else:
                with sqlite3.connect(self.db_path, timeout=5.0) as conn:
                    cursor = conn.execute(
                        """
                        INSERT INTO prediction_sessions (
                            created_at, study_hours, attendance_pct, previous_score,
                            assignment_completion, sleep_hours, participation,
                            previous_performance, prediction, confidence,
                            class_probabilities_json, model_name, model_version
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        params,
                    )
                    self._enforce_retention_sqlite(conn)
                    conn.commit()
                    return int(cursor.lastrowid) if cursor.lastrowid is not None else None
        except Exception:
            logger.exception("Failed to save prediction session record.")
            return None

    def list_history(self, limit: int = 20) -> HistoryListResponse:
        safe_limit = max(1, min(limit, 100))
        empty_counts = {label: 0 for label in CLASS_LABELS}
        if not self.enabled or not self._ready:
            return HistoryListResponse(
                enabled=False,
                total_sessions=0,
                category_counts=empty_counts,
                retention_days=self.retention_days,
                max_records=self.max_records,
                records=[],
                privacy_note=PRIVACY_NOTE,
            )

        try:
            if self.use_postgres:
                with self._connect_pg() as conn:
                    with conn.cursor() as cur:
                        self._enforce_retention_pg(cur)
                        cur.execute("SELECT COUNT(*) AS cnt FROM prediction_sessions")
                        total_row = cur.fetchone()
                        total_sessions = int(total_row["cnt"]) if total_row else 0

                        cur.execute(
                            "SELECT prediction, COUNT(*) AS cnt "
                            "FROM prediction_sessions GROUP BY prediction"
                        )
                        counts_rows = cur.fetchall()

                        cur.execute(
                            "SELECT * FROM prediction_sessions "
                            "ORDER BY created_at DESC, id DESC LIMIT %s",
                            (safe_limit,),
                        )
                        rows = cur.fetchall()
                    conn.commit()
            else:
                with sqlite3.connect(self.db_path, timeout=5.0) as conn:
                    conn.row_factory = sqlite3.Row
                    self._enforce_retention_sqlite(conn)
                    conn.commit()

                    total_row = conn.execute(
                        "SELECT COUNT(*) AS cnt FROM prediction_sessions"
                    ).fetchone()
                    total_sessions = int(total_row["cnt"]) if total_row else 0

                    counts_rows = conn.execute(
                        "SELECT prediction, COUNT(*) AS cnt "
                        "FROM prediction_sessions GROUP BY prediction"
                    ).fetchall()

                    rows = conn.execute(
                        """
                        SELECT * FROM prediction_sessions
                        ORDER BY created_at DESC, id DESC
                        LIMIT ?
                        """,
                        (safe_limit,),
                    ).fetchall()

            category_counts = dict(empty_counts)
            for row in counts_rows:
                if row["prediction"] in category_counts:
                    category_counts[row["prediction"]] = int(row["cnt"])

            records = [self._row_to_record(row) for row in rows]
            return HistoryListResponse(
                enabled=True,
                total_sessions=total_sessions,
                category_counts=category_counts,
                retention_days=self.retention_days,
                max_records=self.max_records,
                records=records,
                privacy_note=PRIVACY_NOTE,
            )
        except Exception:
            logger.exception("Failed to query prediction history.")
            return HistoryListResponse(
                enabled=False,
                total_sessions=0,
                category_counts=empty_counts,
                retention_days=self.retention_days,
                max_records=self.max_records,
                records=[],
                privacy_note=PRIVACY_NOTE,
            )

    def delete_record(self, record_id: int) -> bool:
        if not self.enabled or not self._ready:
            return False
        if self.use_postgres:
            with self._connect_pg() as conn:
                with conn.cursor() as cur:
                    cur.execute("DELETE FROM prediction_sessions WHERE id = %s", (record_id,))
                    deleted = cur.rowcount > 0
                conn.commit()
                return deleted
        with sqlite3.connect(self.db_path, timeout=5.0) as conn:
            cursor = conn.execute("DELETE FROM prediction_sessions WHERE id = ?", (record_id,))
            conn.commit()
            return cursor.rowcount > 0

    def clear_all(self) -> int:
        if not self.enabled or not self._ready:
            return 0
        if self.use_postgres:
            with self._connect_pg() as conn:
                with conn.cursor() as cur:
                    cur.execute("DELETE FROM prediction_sessions")
                    removed = int(cur.rowcount)
                conn.commit()
                return removed
        with sqlite3.connect(self.db_path, timeout=5.0) as conn:
            cursor = conn.execute("DELETE FROM prediction_sessions")
            conn.commit()
            return int(cursor.rowcount)

    @staticmethod
    def _row_to_record(row: Any) -> HistoryRecord:
        probs_raw: dict[str, Any] = json.loads(row["class_probabilities_json"])
        probs = {str(k): round(float(v), 4) for k, v in probs_raw.items()}
        confidence = round(float(row["confidence"]), 4)
        return HistoryRecord(
            id=int(row["id"]),
            created_at=str(row["created_at"]),
            inputs=StudentFeaturesInput(
                study_hours=float(row["study_hours"]),
                attendance_pct=float(row["attendance_pct"]),
                previous_score=float(row["previous_score"]),
                assignment_completion=float(row["assignment_completion"]),
                sleep_hours=float(row["sleep_hours"]),
                participation=float(row["participation"]),
                previous_performance=int(row["previous_performance"]),
            ),
            prediction=str(row["prediction"]),
            confidence=confidence,
            confidence_pct=round(confidence * 100.0, 1),
            class_probabilities=probs,
            model_name=str(row["model_name"]),
            model_version=str(row["model_version"]),
        )
