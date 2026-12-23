"""Personalized, threshold-based educational recommendation engine.

Generates non-judgmental, actionable guidance tailored to the student's actual
inputs and predicted performance category. Avoids medical/psychological claims and
does not guarantee future academic outcomes.
"""

from __future__ import annotations

from app.core.constants import FEATURE_ORDER, FEATURE_SPECS
from app.schemas.prediction import FeatureHighlight, RecommendationItem, StudentFeaturesInput


def generate_recommendations(
    student: StudentFeaturesInput,
    predicted_category: str,
) -> tuple[list[str], list[RecommendationItem]]:
    """Build prioritized, personalized recommendations from student inputs and prediction."""
    details: list[RecommendationItem] = []

    # 1. Study Hours (target: >= 4.0 hrs/day, priority: < 2.0 hrs/day)
    if student.study_hours < 2.0:
        details.append(
            RecommendationItem(
                feature="study_hours",
                label="Study Hours",
                priority="high",
                title="Establish a steady daily study routine",
                message=(
                    f"At {student.study_hours:g} hrs/day, consider gradually building toward "
                    "3–4 focused hours using 45-minute study blocks separated by short breaks."
                ),
                current_value=student.study_hours,
                target_hint="Aim for 3–4+ hrs/day",
            )
        )
    elif student.study_hours < 4.0:
        details.append(
            RecommendationItem(
                feature="study_hours",
                label="Study Hours",
                priority="medium",
                title="Add structured review time",
                message=(
                    f"You currently study {student.study_hours:g} hrs/day. Adding one extra "
                    "planned review session per day for active recall or practice problems can "
                    "strengthen retention over the term."
                ),
                current_value=student.study_hours,
                target_hint="Aim for 4+ hrs/day",
            )
        )
    elif student.study_hours >= 9.5 and student.sleep_hours < 6.0:
        details.append(
            RecommendationItem(
                feature="study_hours",
                label="Study Hours",
                priority="medium",
                title="Balance heavy study load with recovery time",
                message=(
                    f"Studying {student.study_hours:g} hrs/day alongside {student.sleep_hours:g} "
                    "hrs/night of sleep may be tiring. Prioritizing high-value review topics and "
                    "scheduling rest breaks can make study time more sustainable."
                ),
                current_value=student.study_hours,
                target_hint="Balance with 7–8 hrs rest",
            )
        )

    # 2. Attendance (target: >= 85%, priority: < 75%)
    if student.attendance_pct < 75.0:
        details.append(
            RecommendationItem(
                feature="attendance_pct",
                label="Attendance",
                priority="high",
                title="Prioritize regular class attendance",
                message=(
                    f"With attendance at {student.attendance_pct:g}%, attending more live "
                    "classes can help you catch explanations, announcements, and key examples "
                    "early. If you miss a session, borrow notes and review slides the same day."
                ),
                current_value=student.attendance_pct,
                target_hint="Aim for 85%+",
            )
        )
    elif student.attendance_pct < 85.0:
        details.append(
            RecommendationItem(
                feature="attendance_pct",
                label="Attendance",
                priority="medium",
                title="Keep building attendance consistency",
                message=(
                    f"Your attendance is {student.attendance_pct:g}%. Moving above 85% can "
                    "keep you aligned with pacing and reduce last-minute catch-up before exams."
                ),
                current_value=student.attendance_pct,
                target_hint="Aim for 85%+",
            )
        )

    # 3. Assignment Completion (target: >= 85%, priority: < 70%)
    if student.assignment_completion < 70.0:
        details.append(
            RecommendationItem(
                feature="assignment_completion",
                label="Assignment Completion",
                priority="high",
                title="Create a weekly submission checklist",
                message=(
                    f"At {student.assignment_completion:g}% completion, breaking larger tasks "
                    "into smaller mid-week milestones with calendar reminders can help turn in "
                    "more coursework on time."
                ),
                current_value=student.assignment_completion,
                target_hint="Aim for 85%+",
            )
        )
    elif student.assignment_completion < 85.0:
        details.append(
            RecommendationItem(
                feature="assignment_completion",
                label="Assignment Completion",
                priority="medium",
                title="Close the remaining assignment gap",
                message=(
                    f"You are completing {student.assignment_completion:g}% of assignments. "
                    "Setting a target finish date 24 hours before deadlines leaves time for "
                    "final checks and questions."
                ),
                current_value=student.assignment_completion,
                target_hint="Aim for 85%+",
            )
        )

    # 4. Sleep Hours (target: 7.0–9.0 hrs/night, no medical claims)
    if student.sleep_hours < 6.0:
        details.append(
            RecommendationItem(
                feature="sleep_hours",
                label="Sleep Hours",
                priority="high",
                title="Build a more consistent sleep schedule",
                message=(
                    f"Getting {student.sleep_hours:g} hrs/night leaves limited rest between "
                    "study days. Planning earlier wrap-up times for late-night studying can "
                    "help maintain steady focus during classes."
                ),
                current_value=student.sleep_hours,
                target_hint="Aim for 7–8.5 hrs/night",
            )
        )
    elif student.sleep_hours < 7.0:
        details.append(
            RecommendationItem(
                feature="sleep_hours",
                label="Sleep Hours",
                priority="medium",
                title="Protect a full nightly rest window",
                message=(
                    f"At {student.sleep_hours:g} hrs/night, shifting bedtime 30–60 minutes "
                    "earlier may help you feel more refreshed for morning lectures and review."
                ),
                current_value=student.sleep_hours,
                target_hint="Aim for 7–8.5 hrs/night",
            )
        )
    elif student.sleep_hours > 9.5:
        details.append(
            RecommendationItem(
                feature="sleep_hours",
                label="Sleep Hours",
                priority="medium",
                title="Maintain a steady daily wake-up rhythm",
                message=(
                    f"With {student.sleep_hours:g} hrs/night logged, keeping a consistent "
                    "wake-up time can help preserve predictable morning study blocks."
                ),
                current_value=student.sleep_hours,
                target_hint="Typical target: 7–8.5 hrs/night",
            )
        )

    # 5. Previous Score (target: >= 75%, priority: < 60%)
    if student.previous_score < 60.0:
        details.append(
            RecommendationItem(
                feature="previous_score",
                label="Previous Score",
                priority="high",
                title="Review past assessment errors systematically",
                message=(
                    f"Your previous score of {student.previous_score:g}% suggests revisiting "
                    "earlier exams or quizzes to list recurring mistakes, then practicing those "
                    "core topics with worked examples or office hours."
                ),
                current_value=student.previous_score,
                target_hint="Target steady growth past 70–75%",
            )
        )
    elif student.previous_score < 75.0:
        details.append(
            RecommendationItem(
                feature="previous_score",
                label="Previous Score",
                priority="medium",
                title="Target high-impact weak topics",
                message=(
                    f"With a previous score of {student.previous_score:g}%, focusing practice "
                    "on the 2–3 chapters where most points were lost can build confidence "
                    "ahead of the next assessment."
                ),
                current_value=student.previous_score,
                target_hint="Aim for 75%+",
            )
        )

    # 6. Class Participation (target: >= 7.0/10, priority: < 4.5/10)
    if student.participation < 4.5:
        details.append(
            RecommendationItem(
                feature="participation",
                label="Class Participation",
                priority="medium",
                title="Start with one small classroom interaction each week",
                message=(
                    f"At {student.participation:g}/10 participation, jotting down one question "
                    "before class or contributing briefly in small-group discussions is an easy "
                    "way to engage actively with the material."
                ),
                current_value=student.participation,
                target_hint="Aim for 7+/10",
            )
        )
    elif student.participation < 7.0:
        details.append(
            RecommendationItem(
                feature="participation",
                label="Class Participation",
                priority="medium",
                title="Deepen active engagement in class",
                message=(
                    f"With participation at {student.participation:g}/10, summarizing key "
                    "takeaways aloud, joining study groups, or checking in with instructors "
                    "after difficult lectures can reinforce understanding."
                ),
                current_value=student.participation,
                target_hint="Aim for 7+/10",
            )
        )

    # 7. Previous Performance rating (target: >= 7/10, priority: < 5/10)
    if student.previous_performance < 5:
        details.append(
            RecommendationItem(
                feature="previous_performance",
                label="Previous Performance",
                priority="high",
                title="Break the term into short recovery goals",
                message=(
                    f"Given a prior standing of {student.previous_performance}/10, focus first "
                    "on consistent attendance and weekly assignments before expanding into "
                    "heavier practice sets."
                ),
                current_value=student.previous_performance,
                target_hint="Build step-by-step toward 6–7+/10",
            )
        )
    elif student.previous_performance < 7 and predicted_category in {
        "Needs Improvement",
        "Average",
    }:
        details.append(
            RecommendationItem(
                feature="previous_performance",
                label="Previous Performance",
                priority="medium",
                title="Track progress across two-week checkpoints",
                message=(
                    f"With a previous performance rating of {student.previous_performance}/10, "
                    "checking quiz scores and completed tasks every two weeks makes progress "
                    "easier to spot and adjust early."
                ),
                current_value=student.previous_performance,
                target_hint="Aim for 7+/10",
            )
        )

    # Ensure every student profile receives tailored, category-aware encouragement / stretch steps
    if not details:
        if predicted_category == "Excellent":
            details.append(
                RecommendationItem(
                    feature="study_hours",
                    label="Study Routine",
                    priority="maintain",
                    title="Sustain current habits and try peer teaching",
                    message=(
                        f"Your current habits ({student.study_hours:g} hrs/day study, "
                        f"{student.attendance_pct:g}% attendance, "
                        f"{student.assignment_completion:g}% assignments) align strongly with "
                        "the Excellent band in this model. Explaining concepts to peers or "
                        "practicing past papers under timed conditions can keep skills sharp."
                    ),
                    current_value=student.study_hours,
                    target_hint="Maintain balance & pacing",
                )
            )
        else:
            details.append(
                RecommendationItem(
                    feature="previous_score",
                    label="Assessment Prep",
                    priority="maintain",
                    title="Use spaced practice to strengthen consistency",
                    message=(
                        f"Your core habits look steady relative to our targets (current estimate: "
                        f"{predicted_category}). Short weekly cumulative reviews and timed "
                        "self-quizzes can help consolidate prior concepts across the term."
                    ),
                    current_value=student.previous_score,
                    target_hint="Sustain weekly review rhythm",
                )
            )
    elif predicted_category in {"Good", "Excellent"} and len(details) < 3:
        details.append(
            RecommendationItem(
                feature="attendance_pct",
                label="Consistency",
                priority="maintain",
                title="Maintain your strong baseline habits",
                message=(
                    f"Your profile reflects an estimated {predicted_category} standing with "
                    f"{student.attendance_pct:g}% attendance and {student.assignment_completion:g}% "
                    "assignments completed. Keeping those habits steady reduces cramming risk."
                ),
                current_value=student.attendance_pct,
                target_hint="Keep above 85%",
            )
        )

    # Sort high priority first, then medium, then maintain
    priority_rank = {"high": 0, "medium": 1, "maintain": 2}
    details.sort(key=lambda item: priority_rank[item.priority])

    summary_strings = [f"{item.title}: {item.message}" for item in details]
    return summary_strings, details


def build_feature_highlights(
    student: StudentFeaturesInput,
    dataset_means: dict[str, float] | None = None,
) -> list[FeatureHighlight]:
    """Compare each input against documented targets and dataset averages."""
    highlights: list[FeatureHighlight] = []
    values = student.model_dump()

    for name in FEATURE_ORDER:
        spec = FEATURE_SPECS[name]
        val = values[name]
        mean = dataset_means.get(name) if dataset_means else None

        if name == "sleep_hours":
            target_hint = "7–9 hrs/night"
            if 7.0 <= val <= 8.5:
                status = "strong"
            elif 6.0 <= val <= 9.5:
                status = "on_target"
            else:
                status = "below_target"
        else:
            target = spec["target_threshold"]
            priority = spec["priority_threshold"]
            target_hint = f">= {target:g}{spec['unit']}" if spec["unit"] == "%" else f">= {target:g} {spec['unit']}"
            if val >= target:
                status = "strong"
            elif val >= priority:
                status = "on_target"
            else:
                status = "below_target"

        highlights.append(
            FeatureHighlight(
                feature=name,
                label=spec["label"],
                value=val,
                unit=spec["unit"],
                dataset_mean=round(mean, 2) if mean is not None else None,
                target_hint=target_hint,
                status=status,
            )
        )
    return highlights
