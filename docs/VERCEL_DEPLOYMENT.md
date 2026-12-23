# SmartPredict AI — Vercel Deployment Guide

## Selected Architecture (Option B)

- **Frontend (React + Vite):** Deployed on **Vercel** using [frontend/vercel.json](file:///c:/Smart%20Predict/frontend/vercel.json).
- **Backend (FastAPI + Scikit-learn + Joblib):** Deployed on a persistent container host (Render, Railway, Fly.io, or Google Cloud Run) using the verified [backend/Dockerfile](file:///c:/Smart%20Predict/backend/Dockerfile).

### Why Option B?
1. Scientific ML packages (`scikit-learn`, `scipy`, `pandas`, `numpy`) fit reliably in a standard Docker container without hitting tight serverless function size or cold-start limits.
2. SQLite prediction history requires durable persistent disk/volume storage, which serverless functions do not guarantee.

---

## Step 1 — Deploy the Backend Container

1. Deploy `backend/` as a Docker web service (Render / Railway / Fly.io / Cloud Run).
2. Expose port `8000`.
3. Configure a persistent volume mounted at `/app/data/runtime`.
4. Set environment variables (see [PRODUCTION_ENVIRONMENT.md](PRODUCTION_ENVIRONMENT.md)):
   - `ENVIRONMENT=production`
   - `CORS_ORIGINS=https://<your-vercel-domain>.vercel.app`
   - `HISTORY_DB_PATH=data/runtime/predictions_history.db`
5. Verify `GET https://<your-backend-domain>/health` returns `"status": "ok"` and `"model_loaded": true`.

---

## Step 2 — Deploy the Frontend on Vercel

1. Import `https://github.com/Andrew-57/SmartPredict-AI` into Vercel.
2. Set **Root Directory** to `frontend`.
3. Vercel automatically reads [frontend/vercel.json](file:///c:/Smart%20Predict/frontend/vercel.json):
   - Install Command: `npm ci`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - SPA Rewrite: `/(.*) -> /index.html` (ensures all 6 routes work on direct load & refresh)
4. Add Environment Variable in Vercel **Settings → Environment Variables**:
   - `VITE_API_BASE_URL=https://<your-backend-domain>`
5. Deploy a **Preview** build first, verify `/`, `/dashboard`, `/predict`, `/results`, `/analytics`, and `/about`, then promote to **Production**.
6. Update backend `CORS_ORIGINS` to include the exact final Vercel production domain.

> **Status Note:** Vercel CLI is not installed on this machine, so no live Vercel deployment URL was created in this session.
