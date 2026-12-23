# SmartPredict AI — Deployment Guide

SmartPredict AI supports both direct local execution (without Docker) and containerized execution via Docker Compose.

> **Status Note:** This repository is prepared and validated for local and containerized deployment. It has **not** been publicly deployed to a cloud host.

---

## 1. Local Execution (Without Docker)

### Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Optional: regenerate dataset & retrain model artifacts
python scripts/train_pipeline.py

uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Verify health: `http://localhost:8000/health`

### Frontend

```bash
cd frontend
npm ci
cp .env.example .env
# Development server (http://localhost:5173):
npm run dev

# Or production build + local preview:
npm run build
npm run preview
```

---

## 2. Containerized Execution (Docker Compose)

From the repository root:

```bash
docker compose up --build -d
```

Services started:
- **Backend API:** `http://localhost:8000` (health check: `/health`, non-root `appuser`, persistent SQLite volume mounted at `/app/data/runtime`)
- **Frontend SPA:** `http://localhost:3000` (served by Nginx Alpine with SPA fallback, security headers, and `/healthz`)

Check status and logs:
```bash
docker compose ps
docker compose logs -f
```

Stop containers:
```bash
docker compose down
# Add -v only if you also want to delete the prediction history volume
```

### Customizing Production URLs

Build-time frontend API URL and runtime backend CORS origins are configurable:

```bash
VITE_API_BASE_URL=https://api.your-domain.example \
CORS_ORIGINS=https://app.your-domain.example \
docker compose up --build -d
```

---

## 3. Cloud Deployment Checklist

When deploying to a managed platform (e.g., Render, Railway, Fly.io, Cloud Run, AWS ECS, or Vercel + API host):

1. Set `ENVIRONMENT=production` on the backend.
2. Set `CORS_ORIGINS` strictly to your deployed frontend origin(s) — avoid `*`.
3. Set `VITE_API_BASE_URL` at frontend **build time** to the HTTPS backend URL.
4. Keep `ENABLE_HISTORY=true` only if durable disk/volume storage is attached, or switch to `ENABLE_HISTORY=false` for stateless deployments.
5. Do not commit `.env` files, secrets, or local `.db` runtime files.
6. Confirm health checks target `GET /health` (backend) and `GET /healthz` (frontend).
7. Terminate TLS/HTTPS at the reverse proxy or hosting platform edge.
8. Never accept or deserialize user-uploaded model `.joblib`/`.pkl` files.
