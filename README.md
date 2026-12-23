# SmartPredict AI – Student Performance Predictor

**SmartPredict AI** is a complete, educational full-stack machine learning web application that estimates student academic performance across four categories from seven study and lifestyle parameters.

> **Educational Disclaimer:** This project uses a transparently documented **synthetic educational dataset** generated programmatically for portfolio and demonstration purposes. Predictions are **estimates only**—not official academic evaluations—and evaluation metrics reflect performance on **simulated data**, not real-world predictive validity.

---

## 1. Problem Statement

Students and educators exploring machine learning often encounter isolated notebooks that never connect data preprocessing, model evaluation, input validation, API reliability, and an interactive user interface. SmartPredict AI bridges that gap by turning a reproducible classification pipeline into a cohesive, tested web application.

## 2. Objectives

1. Collect and strictly validate seven student academic and lifestyle parameters.
2. Process requests through a FastAPI backend running a trained scikit-learn classification `Pipeline`.
3. Predict one of four performance bands (`Excellent`, `Good`, `Average`, `Needs Improvement`) alongside `predict_proba` class probabilities.
4. Generate dynamic, non-judgmental, actionable improvement recommendations tied to actual inputs.
5. Present dataset insights, model comparisons, confusion matrices, and prediction results in a clean, responsive React dashboard.

## 3. Features

- **Seven-Parameter Student Prediction Form:** Inline client-side + strict server-side Pydantic v2 validation, synchronized sliders, sample profile loaders, loading states, error handling, and reset controls.
- **Real-Time ML Inference:** Loads a trained `Pipeline` (`StandardScaler` + `LogisticRegression`, selected over `DecisionTreeClassifier` via training-set CV macro F1) and returns full class probabilities.
- **Personalized Recommendation Engine:** Dedicated module evaluating all 7 thresholds plus study/sleep overload balance and predicted band—avoiding identical canned responses.
- **Interactive Analytics Dashboard:** Recharts visualizations powered by actual CSV aggregates and evaluation artifacts (Study Hours vs Performance bands & scatter toggle, Attendance vs Performance trend, Previous Score histogram, Category Distribution, Feature Importance, Model Comparison, Confusion Matrix switcher, and Dataset Validation Audit).
- **Optional Non-PII Session History:** Lightweight SQLite log storing only numeric inputs, predictions, probabilities, model version, and timestamp—zero student names or identifiers—with retention rules and single/bulk deletion.
- **Batch Prediction API:** `POST /batch-predict` with strict per-record validation and configurable batch/body limits.
- **Container & Production Ready:** Pinned dependencies, Dockerfiles, Nginx SPA config, Docker Compose with health checks, structured JSON logging, and security headers.

## 4. Technology Stack

| Layer | Technologies (Exact Pinned Versions) |
|---|---|
| **Frontend** | React `19.3.1`, Vite `6.4.6`, JavaScript, Tailwind CSS `4.3.5` (`@tailwindcss/vite`), React Router `7.18.8`, Recharts `2.15.4`, Lucide React `0.469.0`, Axios `1.23.0` |
| **Backend** | Python `3.14.0`, FastAPI `0.168.4`, Uvicorn `0.58.0`, Pydantic `2.14.4`, `pydantic-settings 2.16.4`, Pandas `3.1.2`, NumPy `2.5.5`, SQLite (stdlib `sqlite3`) |
| **Machine Learning** | Scikit-learn `1.10.0` (`LogisticRegression`, `DecisionTreeClassifier`, `StandardScaler`, `Pipeline`, `GridSearchCV`, `StratifiedKFold`), Joblib `1.6.0` |
| **Testing** | Pytest `9.2.0`, FastAPI `TestClient`, HTTPX `0.29.0`, Vitest `3.2.7`, Testing Library (`@testing-library/react 16.3.3`, `@testing-library/user-event 14.6.15`, `jsdom 26.1.0`) |
| **Deployment** | Dockerfiles (Python `3.14-slim`, Node `22-alpine`, Nginx `1.27-alpine`), Docker Compose |

## 5. System Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full Mermaid diagrams covering system architecture, ML workflow, and user workflow.

```text
Browser (React 19 + Vite + Tailwind + Recharts)
        │  Axios JSON REST (VITE_API_BASE_URL)
        ▼
FastAPI Backend (Pydantic v2, CORS, Size Guard, JSON Logs)
   ├── ModelPredictor  ──► backend/artifacts/smartpredict_model.joblib
   ├── Recommendations ──► app/services/recommendations.py
   ├── Analytics       ──► backend/data/student_data.csv
   └── HistoryStore    ──► SQLite (non-PII, retention + delete)
```

## 6. Dataset Description

- **File:** `backend/data/student_data.csv` (`2,400` synthetic records, `seed=42`)
- **Features (7):** `study_hours` (`0–12`), `attendance_pct` (`0–100`), `previous_score` (`0–100`), `assignment_completion` (`0–100`), `sleep_hours` (`0–12`), `participation` (`1–10`), `previous_performance` (`1–10` integer)
- **Target:** `performance_category` (`Needs Improvement`: 407, `Average`: 591, `Good`: 619, `Excellent`: 783)
- **Full provenance, distributions & composite scoring formula:** [docs/DATASET_DOCUMENTATION.md](docs/DATASET_DOCUMENTATION.md)

## 7. Machine Learning Methodology & Evaluation Results

Both `DecisionTreeClassifier` and `LogisticRegression` (with `StandardScaler` inside a `Pipeline`) were tuned using **5-fold stratified cross-validation on the training split only** (`1,920` rows), then evaluated once on the untouched holdout test split (`480` rows).

| Model | 5-Fold CV Macro F1 | Test Accuracy | Test Precision (Macro) | Test Recall (Macro) | Test F1 (Macro) | Selected |
|---|---:|---:|---:|---:|---:|:---:|
| **Logistic Regression** | **0.8479 ± 0.0222** | **0.8667** | **0.8656** | **0.8666** | **0.8660** | Yes |
| Decision Tree Classifier | 0.7694 ± 0.0250 | 0.7729 | 0.7740 | 0.7692 | 0.7704 | No |

*Metrics measure performance on simulated data only.*  
Detailed confusion matrices, per-class reports, and feature importance analysis: [docs/ML_METHODOLOGY.md](docs/ML_METHODOLOGY.md).

## 8. API Endpoints

Full request/response schemas and error payloads: [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md).

- `GET /` — API welcome and status
- `GET /health` — Backend health, dataset, and model availability
- `GET /model-info` — Active model metadata, feature schema, classes, provenance
- `POST /predict` — Predict performance, return probabilities & personalized recommendations
- `POST /batch-predict` — Batch predictions with configured limits
- `GET /analytics` — Real dataset aggregations and model evaluation metrics
- `GET /feature-importance` — Normalized feature weights with non-causation notice
- `GET /predictions/history` — Recent non-PII session records
- `DELETE /predictions/history/{id}` — Delete a single session record
- `DELETE /predictions/history` — Clear all session history

## 9. Folder Structure

```text
Smart Predict/
├── backend/
│   ├── app/
│   │   ├── api/routes.py
│   │   ├── core/ (config.py, constants.py, logging_config.py)
│   │   ├── ml/ (generate_dataset.py, preprocessing.py, train.py, predictor.py)
│   │   ├── schemas/prediction.py
│   │   ├── services/ (recommendations.py, analytics.py, history_store.py)
│   │   └── main.py
│   ├── artifacts/ (smartpredict_model.joblib + JSON metadata/metrics)
│   ├── data/student_data.csv
│   ├── scripts/train_pipeline.py
│   ├── tests/ (conftest.py, test_api.py, test_ml.py)
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/ (CategoryBadge, ConfidenceMeter, ConfusionMatrix, DisclaimerBanner, StatePanels)
│   │   ├── hooks/usePredictionSession.jsx
│   │   ├── layouts/AppLayout.jsx
│   │   ├── pages/ (HomePage, DashboardPage, PredictPage, ResultsPage, AnalyticsPage, AboutPage)
│   │   ├── services/api.js
│   │   ├── utils/ (constants.js, validation.js)
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── tests/ (setup.js, app.test.jsx)
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.js
├── docs/
│   ├── API_DOCUMENTATION.md
│   ├── ARCHITECTURE.md
│   ├── DATASET_DOCUMENTATION.md
│   ├── DEPLOYMENT.md
│   ├── ML_METHODOLOGY.md
│   └── TEST_REPORT.md
├── .gitignore
├── docker-compose.yml
└── README.md
```

## 10. Installation & Local Running Instructions

### Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env

# Optional: regenerate dataset & retrain artifacts
python scripts/train_pipeline.py

# Run API server (http://localhost:8000)
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### Frontend

```bash
cd frontend
npm ci
cp .env.example .env

# Run Vite dev server (http://localhost:5173)
npm run dev
```

## 11. Testing Instructions

```bash
# Backend & ML tests (32 passed)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend component tests (6 passed) & production build
cd frontend
npm test
npm run build
```

Full test results & live integration log: [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

## 12. Screenshots / Demonstration Guide

Live screenshots are not committed because Chrome remote debugging was unavailable during automated verification. To demonstrate the application locally:

1. **Home (`/`):** Confirm the sidebar badge displays `API & Model Ready` and review capabilities and schema overview.
2. **Predict Performance (`/predict`):** Click `Predict Performance` with empty fields to demonstrate inline validation, then try `High-Engagement Sample` and `Needs Support Sample` to compare distinct predictions and recommendations.
3. **Prediction Results (`/results`):** Inspect the category badge, circular confidence meter, 4-class probability bar chart, feature insights, and priority-tagged recommendation cards.
4. **Dashboard (`/dashboard`):** View saved non-PII sessions, toggle between Dataset and Sessions pie charts, inspect the model summary bar chart, and test Delete / Clear History.
5. **Analytics (`/analytics`):** Toggle Study Hours between `Bands` and `Scatter`, inspect Attendance vs Performance, Previous Score histogram, Feature Importance, and toggle the Confusion Matrix between Logistic Regression and Decision Tree Classifier.
6. **About (`/about`):** Walk through the architecture flow, synthetic target formula, API reference table, and educational limitations.

## 13. Deployment Instructions

Run with Docker Compose from the project root:

```bash
docker compose up --build -d
```

Frontend serves on `http://localhost:3000`; backend API serves on `http://localhost:8000`.  
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for environment variables and cloud checklist.

## 14. Limitations

- Built on a synthetic dataset; results do not generalize to or validate against real student populations.
- Omits important real-world factors (course rigor, instructional quality, socioeconomic context, well-being, learning accommodations).
- Model confidence (`predict_proba`) and feature importance represent statistical associations within the fitted model—never certainty or causation.
- Does not include authentication or role-based access control; intended for local/educational single-user demonstrations.

## 15. Future Enhancements

- Train and benchmark on an anonymized, ethically approved real-world educational dataset (e.g., UCI Student Performance) with strict fairness audits.
- Add CSV upload UI in the frontend wired to the existing `POST /batch-predict` endpoint.
- Add SHAP or permutation importance plots alongside standardized coefficients.
- Add Playwright E2E browser tests in CI and automated Docker image smoke testing.
- Implement optional authentication and encrypted database storage if deployed for multi-user classrooms.

## 16. Disclaimer

SmartPredict AI is strictly an educational and portfolio demonstration project. Outputs are simulated machine learning estimates and must never be used for grading, admissions, academic standing, or disciplinary decisions.
