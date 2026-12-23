# SmartPredict AI — Production Environment Variables

## Frontend (Vercel)

| Variable | Required | Example | Purpose |
|---|:---:|---|---|
| `VITE_API_BASE_URL` | Yes | `https://smartpredict-api.example.com` | Base URL of the deployed HTTPS FastAPI backend (no trailing slash). Never store secrets in `VITE_` variables. |

## Backend (Docker / Render / Railway / Fly.io / Cloud Run)

| Variable | Default | Example | Purpose |
|---|---|---|---|
| `ENVIRONMENT` | `development` | `production` | Controls runtime mode. |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | `https://smartpredict-ai.vercel.app` | Comma-separated allowed frontend origins (no wildcards in production). |
| `LOG_LEVEL` | `INFO` | `INFO` | Structured JSON log level. |
| `MAX_BATCH_SIZE` | `100` | `100` | Maximum records accepted per `POST /batch-predict`. |
| `MAX_REQUEST_BODY_BYTES` | `1048576` | `1048576` | Maximum HTTP request body size (bytes). |
| `DATA_PATH` | `data/student_data.csv` | `data/student_data.csv` | Path to the synthetic dataset CSV. |
| `MODEL_DIR` | `artifacts` | `artifacts` | Directory containing `smartpredict_model.joblib` and JSON metadata. |
| `ENABLE_HISTORY` | `true` | `true` | Toggle SQLite prediction history persistence. |
| `HISTORY_DB_PATH` | `data/predictions_history.db` | `data/runtime/predictions_history.db` | SQLite file path (point to a persistent volume in production). |
| `HISTORY_RETENTION_DAYS` | `90` | `90` | Auto-purge records older than N days. |
| `HISTORY_MAX_RECORDS` | `500` | `500` | Maximum retained prediction history rows. |

*Never commit `.env` files or private credentials to Git.*
