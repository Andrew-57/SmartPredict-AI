# SmartPredict AI — API Documentation

Base URL (local development): `http://localhost:8000`  
Interactive OpenAPI docs: `http://localhost:8000/docs`  
Content-Type: `application/json`

All responses include security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`), an `X-Request-ID` header, and `Cache-Control: no-store`.

---

## Endpoints Summary

| Method | Path | Purpose | Success Code |
|---|---|---|---|
| `GET` | `/` | API welcome and runtime status | `200` |
| `GET` | `/health` | Backend readiness, dataset & model availability | `200` |
| `GET` | `/model-info` | Active model metadata, feature schema, classes, provenance | `200` |
| `POST` | `/predict` | Validate 7 inputs, predict category, return confidence & recommendations | `200` |
| `POST` | `/batch-predict` | Predict multiple student records (bounded by `MAX_BATCH_SIZE`) | `200` |
| `GET` | `/analytics` | Dataset aggregate insights and model evaluation metrics | `200` |
| `GET` | `/feature-importance` | Model-derived feature weights with non-causation notice | `200` |
| `GET` | `/predictions/history` | List recent non-PII prediction sessions (`?limit=20`, max `100`) | `200` |
| `DELETE` | `/predictions/history/{id}` | Delete a single stored prediction session | `200` |
| `DELETE` | `/predictions/history` | Clear all stored prediction sessions | `200` |

---

## Request Validation Rules (`StudentFeaturesInput`)

All 7 fields are required. Extra unexpected fields are rejected (`extra="forbid"`). Booleans, strings, `NaN`, and `Infinity` are rejected. Values are never silently clamped.

| Field | Type | Range | Description |
|---|---|---|---|
| `study_hours` | `float` | `0.0 – 12.0` | Average daily study hours |
| `attendance_pct` | `float` | `0.0 – 100.0` | Class attendance percentage |
| `previous_score` | `float` | `0.0 – 100.0` | Recent assessment score |
| `assignment_completion` | `float` | `0.0 – 100.0` | On-time assignment completion percentage |
| `sleep_hours` | `float` | `0.0 – 12.0` | Average nightly sleep hours |
| `participation` | `float` | `1.0 – 10.0` | Classroom participation score |
| `previous_performance` | `int` | `1 – 10` | Whole-number prior academic standing |

---

## Detailed Endpoint Reference

### `GET /health`

```json
{
  "status": "ok",
  "environment": "development",
  "model_loaded": true,
  "model_name": "Logistic Regression",
  "model_version": "1.0.0",
  "dataset_loaded": true,
  "history_enabled": true,
  "message": "Backend and trained ML model are ready."
}
```

If model artifacts fail to load or are missing, `/health` returns `200` with `"status": "degraded"` and `"model_loaded": false`, while prediction endpoints return `503 Service Unavailable`.

### `POST /predict`

**Request:**
```json
{
  "study_hours": 5.5,
  "attendance_pct": 86,
  "previous_score": 74,
  "assignment_completion": 88,
  "sleep_hours": 7.5,
  "participation": 7.0,
  "previous_performance": 7
}
```

**Response (`200 OK`):**
```json
{
  "prediction": "Excellent",
  "confidence": 0.68,
  "confidence_pct": 68.0,
  "class_probabilities": {
    "Needs Improvement": 0.0,
    "Average": 0.0021,
    "Good": 0.3179,
    "Excellent": 0.68
  },
  "recommendations": [
    "Target high-impact weak topics: With a previous score of 74%, focusing practice on the 2–3 chapters where most points were lost can build confidence ahead of the next assessment."
  ],
  "recommendation_details": [
    {
      "feature": "previous_score",
      "label": "Previous Score",
      "priority": "medium",
      "title": "Target high-impact weak topics",
      "message": "With a previous score of 74%, focusing practice on the 2–3 chapters where most points were lost can build confidence ahead of the next assessment.",
      "current_value": 74.0,
      "target_hint": "Aim for 75%+"
    }
  ],
  "input_summary": { "...": "validated 7 fields" },
  "feature_highlights": [ "...": "7 items comparing value vs dataset mean & target" ],
  "model_name": "Logistic Regression",
  "model_version": "1.0.0",
  "session_id": 1,
  "predicted_at": "2026-12-23T15:25:00+00:00",
  "confidence_note": "Confidence reflects the model's estimated class probability (predict_proba)...",
  "disclaimer": "Trained on a transparently documented synthetic educational dataset..."
}
```

### `POST /batch-predict`

Accepts `{ "records": [ <StudentFeaturesInput>, ... ] }`.

- Empty `records`: returns `422`.
- Exceeds `MAX_BATCH_SIZE` (default `100`): returns `400`.
- Exceeds `MAX_REQUEST_BODY_BYTES` (default `1048576` bytes / 1 MB): returns `413`.

### Error Format

Validation error (`422`):
```json
{
  "error": "validation_error",
  "message": "One or more input fields failed validation.",
  "details": [
    {
      "field": "attendance_pct",
      "message": "Input should be less than or equal to 100"
    }
  ]
}
```

Model unavailable (`503`):
```json
{
  "error": "model_unavailable",
  "message": "The prediction model is currently unavailable. Please try again later."
}
```

Unhandled server error (`500`) never exposes internal paths or stack traces.
