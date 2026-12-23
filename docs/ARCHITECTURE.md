# SmartPredict AI — Architecture & Workflows

This document illustrates the runtime architecture, machine learning pipeline workflow, and end-to-end user workflow for **SmartPredict AI – Student Performance Predictor**.

## 1. System Architecture

```mermaid
flowchart LR
    User["User (Web Browser)"]
    UI["React 19 + Vite SPA\n(Tailwind CSS, Recharts, Router)"]
    API["FastAPI Backend\n(Pydantic v2, CORS, Size Guard, JSON Logs)"]
    ML["Scikit-learn Pipeline\n(Joblib: StandardScaler + LogisticRegression)"]
    Rec["Recommendation Engine\n(Threshold-based Guidance)"]
    Analytics["Analytics Service\n(Cached CSV Aggregations)"]
    CSV[("Synthetic Dataset\nstudent_data.csv")]
    DB[("SQLite History Store\npredictions_history.db (No PII)")]

    User --> UI
    UI -->|"Axios REST JSON\n(VITE_API_BASE_URL)"| API
    API --> ML
    API --> Rec
    API --> Analytics
    API --> DB
    Analytics --> CSV
    ML -. "Loaded on startup\nfrom artifacts/" .-> Artifacts[("Model Artifacts\n.joblib + .json")]
```

### Architectural Boundaries

- **Presentation Layer (`frontend/`)**: Responsive SPA with persistent sidebar navigation, client-side validation (matching server bounds without mutating inputs), centralized Axios client (`src/services/api.js`), and real-time backend status polling (`GET /health`).
- **API & Security Layer (`backend/app/main.py`, `app/api/routes.py`)**: Enforces Pydantic v2 schema validation, forbids unexpected extra fields, caps request body size (`413`) and batch size (`400`), restricts CORS strictly via `CORS_ORIGINS`, emits security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cache-Control: no-store`), and masks stack traces in production error responses.
- **ML & Domain Layer (`backend/app/ml/`, `app/services/`)**: Keeps feature definitions, bounds, class labels, and recommendation thresholds in a single source of truth (`app/core/constants.py`). Training and inference both execute through saved scikit-learn `Pipeline` objects.
- **Persistence Layer (`backend/data/`)**: Training data resides in `student_data.csv`. Optional prediction session logs reside in SQLite (`predictions_history.db`) using parameterized queries only, storing zero personally identifiable information (PII), with automatic retention pruning (`HISTORY_RETENTION_DAYS`, `HISTORY_MAX_RECORDS`).

---

## 2. Machine Learning Workflow

```mermaid
flowchart TD
    Gen["Generate Synthetic Dataset\n(n=2,400, seed=42)"]
    Load["Load student_data.csv"]
    Clean["Validate Schema & Clean\n(Drop missing, invalid types,\nout-of-range, duplicates)"]
    Split["Stratified 80/20 Split\n(1,920 train / 480 holdout test)"]
    DT["DecisionTreeClassifier\n(5-fold CV GridSearch)"]
    LR["StandardScaler + LogisticRegression\n(5-fold CV GridSearch)"]
    Select["Select Winner Strictly by\nTraining CV Macro F1"]
    Eval["Single Evaluation on\nUntouched Test Split"]
    Save["Serialize Artifacts\n(.joblib + metadata/metrics/config JSON)"]
    Serve["FastAPI ModelPredictor\n(Startup Load + predict_proba)"]

    Gen --> Load --> Clean --> Split
    Split --> DT
    Split --> LR
    DT --> Select
    LR --> Select
    Select --> Eval --> Save --> Serve
```

---

## 3. User Workflow

```mermaid
flowchart TD
    A["Open SmartPredict AI (Home /)"]
    B["Navigate to Predict Performance (/predict)"]
    C["Enter 7 Required Student Parameters\n(or pick a sample profile)"]
    D{"Client Validation\nPasses?"}
    E["Show Inline Field Errors\n(no silent clamping)"]
    F["POST /predict via Axios\n(loading state active)"]
    G{"Backend Validation &\nModel Ready?"}
    H["Display Clean API Error Banner"]
    I["Run Saved Pipeline\n+ Recommendation Engine\n+ Save Non-PII Session"]
    J["Navigate to Results (/results)\nCategory Badge, Confidence Meter,\nProbabilities, Recommendations"]
    K["Explore Dashboard (/dashboard)\n& Analytics (/analytics)"]

    A --> B --> C --> D
    D -- "No" --> E --> C
    D -- "Yes" --> F --> G
    G -- "No" --> H --> C
    G -- "Yes" --> I --> J --> K
```
