"""Reproducible synthetic educational dataset generator.

IMPORTANT:
This script generates a SIMULATED educational dataset using transparent, documented
assumptions. It does NOT represent real student records or expert-validated academic
ground truth.
"""

from __future__ import annotations

import logging
from pathlib import Path

import numpy as np
import pandas as pd

from app.core.constants import FEATURE_ORDER, TARGET_COLUMN

logger = logging.getLogger(__name__)

DEFAULT_NUM_SAMPLES = 2400
DEFAULT_SEED = 42

# Transparent composite index weights (sum to 1.00)
INDEX_WEIGHTS = {
    "previous_score": 0.25,
    "study_hours": 0.20,
    "attendance_pct": 0.18,
    "assignment_completion": 0.17,
    "previous_performance": 0.08,
    "participation": 0.07,
    "sleep_hours": 0.05,
}

# Category thresholds on the 0-100 simulated composite index
CATEGORY_THRESHOLDS = {
    "excellent_min": 76.0,
    "good_min": 60.0,
    "average_min": 44.0,
}

NOISE_STD = 4.2


def _sleep_wellness_score(sleep_hours: np.ndarray) -> np.ndarray:
    """Convert sleep hours into a 0-100 non-linear wellness sub-score."""
    score = np.empty_like(sleep_hours, dtype=float)
    optimal = (sleep_hours >= 7.0) & (sleep_hours <= 8.5)
    score[optimal] = 100.0

    low = sleep_hours < 7.0
    score[low] = np.clip(100.0 - (7.0 - sleep_hours[low]) * 20.0, 15.0, 100.0)

    high = sleep_hours > 8.5
    score[high] = np.clip(100.0 - (sleep_hours[high] - 8.5) * 18.0, 45.0, 100.0)
    return score


def compute_composite_index(df: pd.DataFrame) -> np.ndarray:
    """Compute the documented 0-100 latent academic index from the 7 features."""
    study_norm = np.minimum(df["study_hours"].to_numpy(dtype=float) / 8.0, 1.0) * 100.0
    # Mild fatigue penalty when extreme study hours coincide with very short sleep
    overload_penalty = np.where(
        (df["study_hours"].to_numpy(dtype=float) > 9.5)
        & (df["sleep_hours"].to_numpy(dtype=float) < 5.5),
        6.0,
        0.0,
    )
    study_norm = np.clip(study_norm - overload_penalty, 0.0, 100.0)

    attendance_norm = df["attendance_pct"].to_numpy(dtype=float)
    prev_score_norm = df["previous_score"].to_numpy(dtype=float)
    assignment_norm = df["assignment_completion"].to_numpy(dtype=float)
    sleep_norm = _sleep_wellness_score(df["sleep_hours"].to_numpy(dtype=float))
    participation_norm = ((df["participation"].to_numpy(dtype=float) - 1.0) / 9.0) * 100.0
    prev_perf_norm = ((df["previous_performance"].to_numpy(dtype=float) - 1.0) / 9.0) * 100.0

    composite = (
        INDEX_WEIGHTS["previous_score"] * prev_score_norm
        + INDEX_WEIGHTS["study_hours"] * study_norm
        + INDEX_WEIGHTS["attendance_pct"] * attendance_norm
        + INDEX_WEIGHTS["assignment_completion"] * assignment_norm
        + INDEX_WEIGHTS["previous_performance"] * prev_perf_norm
        + INDEX_WEIGHTS["participation"] * participation_norm
        + INDEX_WEIGHTS["sleep_hours"] * sleep_norm
    )
    return composite


def index_to_category(scores: np.ndarray) -> list[str]:
    """Map simulated composite index scores to the four ordered performance categories."""
    categories: list[str] = []
    for val in scores:
        if val >= CATEGORY_THRESHOLDS["excellent_min"]:
            categories.append("Excellent")
        elif val >= CATEGORY_THRESHOLDS["good_min"]:
            categories.append("Good")
        elif val >= CATEGORY_THRESHOLDS["average_min"]:
            categories.append("Average")
        else:
            categories.append("Needs Improvement")
    return categories


def generate_synthetic_dataset(
    n_samples: int = DEFAULT_NUM_SAMPLES,
    seed: int = DEFAULT_SEED,
) -> pd.DataFrame:
    """Generate a reproducible synthetic student performance dataset.

    Students are drawn from a broad latent engagement distribution (spanning low
    through high academic readiness) with independent per-feature variance so the
    dataset includes realistic edge cases such as high prior scores with lower
    current attendance, or high study hours paired with insufficient sleep.
    """
    if n_samples < 100:
        raise ValueError("n_samples must be at least 100 for a representative dataset.")

    rng = np.random.default_rng(seed)

    # Mixture of latent engagement profiles to populate all 4 bands realistically
    archetype_probs = [0.22, 0.28, 0.28, 0.22]
    archetype_centers = np.array([0.23, 0.45, 0.67, 0.87])
    archetype_spreads = np.array([0.11, 0.10, 0.10, 0.09])

    chosen = rng.choice(len(archetype_centers), size=n_samples, p=archetype_probs)
    latent = np.clip(
        rng.normal(archetype_centers[chosen], archetype_spreads[chosen]),
        0.02,
        0.99,
    )

    # Generate correlated yet noisy features within exact schema bounds
    study_hours = np.clip(0.5 + 8.5 * latent + rng.normal(0.0, 1.45, n_samples), 0.0, 12.0)
    attendance_pct = np.clip(34.0 + 62.0 * latent + rng.normal(0.0, 11.5, n_samples), 0.0, 100.0)
    previous_score = np.clip(22.0 + 74.0 * latent + rng.normal(0.0, 12.0, n_samples), 0.0, 100.0)
    assignment_completion = np.clip(
        26.0 + 72.0 * latent + rng.normal(0.0, 12.5, n_samples), 0.0, 100.0
    )
    sleep_hours = np.clip(
        6.1 + 1.8 * latent + rng.normal(0.0, 1.35, n_samples), 2.5, 11.5
    )
    participation = np.clip(1.4 + 7.9 * latent + rng.normal(0.0, 1.4, n_samples), 1.0, 10.0)

    # Previous performance rating correlates with prior score + latent standing
    prev_perf_continuous = (
        1.0
        + 0.55 * (previous_score / 100.0) * 9.0
        + 0.45 * latent * 9.0
        + rng.normal(0.0, 1.05, n_samples)
    )
    previous_performance = np.clip(np.rint(prev_perf_continuous), 1, 10).astype(int)

    df = pd.DataFrame(
        {
            "study_hours": np.round(study_hours, 1),
            "attendance_pct": np.round(attendance_pct, 1),
            "previous_score": np.round(previous_score, 1),
            "assignment_completion": np.round(assignment_completion, 1),
            "sleep_hours": np.round(sleep_hours, 1),
            "participation": np.round(participation * 2.0) / 2.0,
            "previous_performance": previous_performance,
        }
    )

    # Compute transparent composite score + stochastic noise to reflect unobserved factors
    composite = compute_composite_index(df)
    noisy_index = np.clip(composite + rng.normal(0.0, NOISE_STD, n_samples), 0.0, 100.0)
    df[TARGET_COLUMN] = index_to_category(noisy_index)

    # Enforce canonical column ordering and remove any accidental exact duplicates
    df = df[FEATURE_ORDER + [TARGET_COLUMN]].drop_duplicates().reset_index(drop=True)
    return df


def save_synthetic_dataset(
    output_path: Path,
    n_samples: int = DEFAULT_NUM_SAMPLES,
    seed: int = DEFAULT_SEED,
) -> pd.DataFrame:
    """Generate and persist the synthetic CSV dataset."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df = generate_synthetic_dataset(n_samples=n_samples, seed=seed)
    df.to_csv(output_path, index=False)
    logger.info("Saved %d synthetic student records to %s", len(df), output_path)
    return df
