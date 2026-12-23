# SmartPredict AI — Dataset Documentation

> **Synthetic Data Notice:** This repository uses a programmatically generated **synthetic educational dataset** (`backend/data/student_data.csv`). It does **not** contain real student records, institutional data, or expert-validated academic ground truth.

## 1. Provenance

- **File:** `backend/data/student_data.csv`
- **Generator Script:** `backend/app/ml/generate_dataset.py` (invoked by `backend/scripts/train_pipeline.py`)
- **Random Seed:** `42` (fully deterministic and reproducible)
- **Generated / Retained Records:** `2,400` clean rows (0 missing values, 0 invalid types, 0 out-of-range values, 0 duplicates after validation audit)

## 2. Schema & Observed Distributions

| Column | Type | Domain Range | Min | Max | Mean | Std | Median | Q25 | Q75 |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `study_hours` | float | `0.0–12.0` hrs/day | 0.0 | 12.0 | 5.24 | 2.53 | 5.20 | 3.40 | 7.10 |
| `attendance_pct` | float | `0.0–100.0` % | 10.4 | 100.0 | 67.53 | 18.72 | 67.75 | 53.90 | 82.10 |
| `previous_score` | float | `0.0–100.0` % | 0.0 | 100.0 | 62.37 | 21.75 | 62.85 | 46.70 | 79.40 |
| `assignment_completion` | float | `0.0–100.0` % | 2.2 | 100.0 | 65.12 | 21.20 | 65.35 | 49.60 | 82.10 |
| `sleep_hours` | float | `0.0–12.0` hrs/night | 2.5 | 11.5 | 7.11 | 1.43 | 7.10 | 6.10 | 8.10 |
| `participation` | float | `1.0–10.0` /10 | 1.0 | 10.0 | 5.83 | 2.36 | 6.00 | 4.00 | 7.50 |
| `previous_performance` | int | `1–10` /10 | 1 | 10 | 6.34 | 2.21 | 6 | 5 | 8 |
| `performance_category` | string | 4 ordered classes | — | — | — | — | — | — | — |

## 3. Target Class Distribution

| Category | Label ID | Count | Share |
|---|---:|---:|---:|
| `Needs Improvement` | `0` | 407 | 17.0% |
| `Average` | `1` | 591 | 24.6% |
| `Good` | `2` | 619 | 25.8% |
| `Excellent` | `3` | 783 | 32.6% |

## 4. Transparent Labeling Methodology

Rather than assigning random target labels, each synthetic profile draws from a mixture of four latent engagement distributions (`[0.23, 0.45, 0.67, 0.87]`) with independent Gaussian feature noise so realistic edge cases occur (e.g., high prior scores with lower attendance, or long study hours paired with insufficient sleep).

A simulated 0–100 composite academic index is computed using documented weights:

| Component | Weight | Normalization Rule |
|---|---:|---|
| `previous_score` | 25% | Raw `0–100` |
| `study_hours` | 20% | `min(study_hours / 8.0, 1.0) * 100` (minus `6.0` fatigue penalty when `study_hours > 9.5` and `sleep_hours < 5.5`) |
| `attendance_pct` | 18% | Raw `0–100` |
| `assignment_completion` | 17% | Raw `0–100` |
| `previous_performance` | 8% | `((previous_performance - 1) / 9) * 100` |
| `participation` | 7% | `((participation - 1) / 9) * 100` |
| `sleep_hours` | 5% | Non-linear wellness curve (`100` for `7.0–8.5` hrs; tapers outside this range) |

Gaussian noise (`σ = 4.2`) is added to simulate unmeasured real-world variation before mapping to categories:

- **Excellent:** `score >= 76.0`
- **Good:** `60.0 <= score < 76.0`
- **Average:** `44.0 <= score < 60.0`
- **Needs Improvement:** `score < 44.0`

## 5. Validation & Cleaning Rules (`app/ml/preprocessing.py`)

Before training or computing analytics, records pass through strict checks:

1. Required columns check (all 7 features + `performance_category`).
2. Drop rows with missing values (no silent imputation).
3. Drop rows with invalid target strings outside the 4 defined labels.
4. Reject non-numeric, non-finite (`NaN`/`Inf`), or non-integer `previous_performance` entries.
5. Reject out-of-range values outside documented domain bounds (no silent clipping).
6. Remove exact duplicate rows.

This validation behavior is verified directly on intentionally corrupted DataFrames in `backend/tests/test_ml.py`.
