# SmartPredict AI — Machine Learning Methodology

> **Validity Notice:** All evaluation metrics below measure generalization on a **simulated synthetic dataset** (`seed=42`, `2,400` records). They do **not** establish real-world academic predictive validity.

## 1. Pipeline Overview

- **Controlled label encoding:** Ordinal mapping stored in `backend/artifacts/label_mapping.json`:
  - `0` → `Needs Improvement`
  - `1` → `Average`
  - `2` → `Good`
  - `3` → `Excellent`
- **Data split:** Stratified `80% / 20%` train/test split (`1,920` train, `480` untouched holdout test, `random_state=42`).
- **Leakage prevention:**
  - `StandardScaler` is fitted strictly inside the scikit-learn `Pipeline` during cross-validation and training.
  - Hyperparameter tuning and winning-model selection rely **only** on 5-fold stratified cross-validation (`f1_macro`) over the training split.
  - The holdout test set is evaluated **once** per candidate model after refitting.

## 2. Candidate Model Comparison

| Model | Hyperparameters (CV best) | 5-Fold CV Macro F1 | Test Accuracy | Test Precision (Macro) | Test Recall (Macro) | Test F1 (Macro) | Selected |
|---|---|---:|---:|---:|---:|---:|:---:|
| **Logistic Regression** (`StandardScaler` + `LogisticRegression`) | `alpha = 0.5` | **0.8479 ± 0.0222** | **0.8667** | **0.8656** | **0.8666** | **0.8660** | **Yes** |
| Decision Tree Classifier | `criterion = entropy`, `max_depth = 10`, `min_samples_leaf = 8` | 0.7694 ± 0.0250 | 0.7729 | 0.7740 | 0.7692 | 0.7704 | No |

*Note on scikit-learn 1.10:* `LogisticRegression` uses `alpha` (equivalent to `1/C`) to avoid deprecated `C` warnings.

### Why Logistic Regression Won

The underlying synthetic index combines smooth continuous features mostly linearly with additive noise (`σ = 4.2`). Axis-aligned splits in a single Decision Tree approximate diagonal linear boundaries less smoothly and incur higher variance across folds, whereas standardized Logistic Regression captures the smooth class transitions cleanly without severe overfitting.

## 3. Selected Model Holdout Performance (Logistic Regression)

### Confusion Matrix (`n = 480` test records)

Rows = Actual, Columns = Predicted:

| Actual \ Predicted | Needs Improvement | Average | Good | Excellent |
|---|---:|---:|---:|---:|
| **Needs Improvement** (81) | **73** | 8 | 0 | 0 |
| **Average** (118) | 9 | **101** | 8 | 0 |
| **Good** (124) | 0 | 10 | **99** | 15 |
| **Excellent** (157) | 0 | 0 | 14 | **143** |

All misclassifications occur strictly between adjacent performance bands (0 severe `Needs Improvement ↔ Excellent` errors).

### Per-Class Classification Report

| Class | Precision | Recall | F1-Score | Support |
|---|---:|---:|---:|---:|
| Needs Improvement | 0.8902 | 0.9012 | 0.8957 | 81 |
| Average | 0.8487 | 0.8559 | 0.8523 | 118 |
| Good | 0.8182 | 0.7984 | 0.8082 | 124 |
| Excellent | 0.9051 | 0.9108 | 0.9079 | 157 |

Weighted test metrics: Precision `0.8663`, Recall `0.8667`, F1 `0.8664`.

## 4. Feature Importance (Association, Not Causation)

Normalized mean absolute standardized coefficient across classes (`StandardScaler` ensures unit-variance feature scales):

| Rank | Feature | Normalized Importance |
|---:|---|---:|
| 1 | Previous Score | 0.2541 (25.4%) |
| 2 | Study Hours | 0.2471 (24.7%) |
| 3 | Attendance | 0.1563 (15.6%) |
| 4 | Assignment Completion | 0.1478 (14.8%) |
| 5 | Class Participation | 0.0946 (9.5%) |
| 6 | Previous Performance | 0.0726 (7.3%) |
| 7 | Sleep Hours | 0.0274 (2.7%) |

> Note: Feature importance describes how heavily the model relied on each feature to separate classes in this simulated dataset; it reflects statistical association, not causation. Sleep hours shows a lower linear coefficient magnitude partly because its simulated effect is non-linear (peaking around `7.0–8.5` hrs/night).

## 5. Confidence Calculation

Prediction confidence is taken directly from the fitted pipeline's `predict_proba` output for the winning predicted class. Confidence values lie in `[0.0, 1.0]` and class probabilities sum to `1.0` (rounded to 4 decimals). Confidence indicates how strongly the model favors one band relative to the others for the given input—it is **not** overall model accuracy or certainty of an individual outcome.

## 6. Saved Artifacts (`backend/artifacts/`)

- `smartpredict_model.joblib` — Serialized winning scikit-learn `Pipeline`
- `label_mapping.json` — Controlled class order and ID mapping
- `feature_config.json` — Ordered feature schema, types, bounds, and target thresholds
- `metrics.json` — Complete CV/test metrics, confusion matrices, classification reports, feature importance, and dataset quality audit
- `metadata.json` — Training timestamp, random seed, software versions, provenance, and disclaimer

Reproduce all artifacts locally with:
```bash
cd backend
python scripts/train_pipeline.py
```
