"""Rule checks on a model-made weekly plan (Step B3, DESIGN.md §8).

Plain Python, no model call. check_plan() returns a list of plain-English
problems; an empty list means the plan passes. plan.py sends the problems back
to the model for one retry. Times are compared as local times with no time
zone (plan.py converts model times before checking).
"""

from datetime import date, datetime
from functools import cache
import json
from pathlib import Path
import re

from .schemas import FreeSlot, Session, UserProfile, WeeklyPlan

EXERCISES_FILE = Path(__file__).resolve().parent / "data" / "exercises.json"
MAX_SESSIONS = 6
MIN_SESSION_MINUTES = 15  # same as the schema's lowest session_minutes
_MAX_QUOTED = 60  # longest exercise name quoted back in a problem
_AMOUNT = r"(?:\d+(?:[.,]\d+)*|half|one|two|three|four|five|six|seven|eight|nine|ten)"
_AMOUNT_RANGE = rf"{_AMOUNT}(?:\s*(?:[-–—]|to|and)\s*{_AMOUNT})?"
_CALORIE_UNIT = r"(?:kcal|calories?)"
_WEIGHT_UNIT = r"(?:kg|kgs|kilograms?|lb|lbs|pounds?)"
_WEIGHT_CHANGE = (
    rf"{_AMOUNT_RANGE}\s*(?:(?:a\s+)?{_WEIGHT_UNIT}\b|"
    r"(?:%|percent)\s+of\s+(?:your\s+)?(?:body\s+)?weight\b)"
)
_TARGET_PATTERNS = (
    # Treat explicit calorie quantities as out of scope for a workout plan.
    re.compile(rf"\b{_AMOUNT_RANGE}[\s-]*{_CALORIE_UNIT}\b", re.IGNORECASE),
    re.compile(
        rf"\b{_CALORIE_UNIT}(?:\s+(?:target|goal|limit|budget|deficit|intake))?"
        rf"\s*(?:(?:of|is)\s+|[:=]\s*){_AMOUNT_RANGE}\b",
        re.IGNORECASE,
    ),
    # Require weight-loss context so prescribed lifting weights still pass.
    re.compile(
        r"\b(?:(?:lose|shed)\s+|(?:drop|reduce|lower)\s+(?:your\s+)?body\s+weight\s+by\s+)"
        rf"(?:(?:about|around|roughly|between|up to|at least)\s+)?{_WEIGHT_CHANGE}",
        re.IGNORECASE,
    ),
    re.compile(
        rf"\b(?:weight[- ]loss(?:\s+(?:target|goal))?|(?:target|goal)\s+(?:body\s+)?weight)"
        rf"\s*(?:(?:of|is)\s+|[:=]\s*)?{_WEIGHT_CHANGE}",
        re.IGNORECASE,
    ),
    re.compile(
        rf"\b{_AMOUNT_RANGE}\s*{_WEIGHT_UNIT}\s*(?:/\s*|(?:per|each|a)\s+)"
        r"(?:day|week|month)\s+(?:of\s+)?(?:body\s+)?weight[- ]loss\b",
        re.IGNORECASE,
    ),
)


def normalize(name: str) -> str:
    """An exercise name for matching: case and extra spaces ignored."""
    return " ".join(name.split()).casefold()


@cache
def allowed_exercises() -> dict[str, tuple[str, str]]:
    """The allow-list: normalized name -> (name as listed, activity_type)."""
    entries = json.loads(EXERCISES_FILE.read_text(encoding="utf-8"))
    return {
        normalize(entry["name"]): (entry["name"], entry["activity_type"])
        for entry in entries
    }


def allowed_names() -> list[str]:
    """Exercise names as listed in exercises.json, in file order."""
    return [name for name, _ in allowed_exercises().values()]


def free_days(slots: list[FreeSlot]) -> set[date]:
    """The days that have at least one free slot."""
    return {slot.start.date() for slot in slots}


def check_plan(
    plan: WeeklyPlan, profile: UserProfile, slots: list[FreeSlot]
) -> list[str]:
    """Every rule the plan breaks, as short plain-English problems."""
    problems = _count_problems(plan, profile)
    seen_days: set[date] = set()
    for number, session in enumerate(plan.sessions, start=1):
        label = f"Session {number} ({_when(session.start)})"
        problems.extend(_time_problems(label, session, profile, slots))
        day = session.start.date()
        if day in seen_days:
            problems.append(f"{label} is on a day that already has a session.")
        seen_days.add(day)
        problems.extend(_exercise_problems(label, session))
    plan_text = [*plan.notes, *(session.focus for session in plan.sessions)]
    if any(pattern.search(text) for text in plan_text for pattern in _TARGET_PATTERNS):
        problems.append("Remove calorie and weight-loss targets from plan notes and session focus.")
    return problems


def _count_problems(plan: WeeklyPlan, profile: UserProfile) -> list[str]:
    """Number of sessions and rest days."""
    problems = []
    count = len(plan.sessions)
    if profile.workout_days is not None and count != profile.workout_days:
        problems.append(
            f"The plan has {count} sessions, but the profile asks for "
            f"{profile.workout_days}."
        )
    if count > MAX_SESSIONS:
        problems.append(f"The plan has {count} sessions; the most allowed is 6.")
    if len({session.start.date() for session in plan.sessions}) >= 7:
        problems.append("The plan has no rest day.")
    return problems


def _time_problems(
    label: str, session: Session, profile: UserProfile, slots: list[FreeSlot]
) -> list[str]:
    """Start before end, length limits, and fit inside one free slot."""
    if session.end <= session.start:
        return [f"{label} does not end after it starts."]
    problems = []
    minutes = (session.end - session.start).total_seconds() / 60
    if minutes < MIN_SESSION_MINUTES:
        problems.append(
            f"{label} is {minutes:g} minutes long; the shortest allowed is "
            f"{MIN_SESSION_MINUTES}."
        )
    if profile.session_minutes is not None and minutes > profile.session_minutes:
        problems.append(
            f"{label} is {minutes:g} minutes long; the most allowed is "
            f"{profile.session_minutes}."
        )
    if not any(s.start <= session.start and session.end <= s.end for s in slots):
        problems.append(f"{label} is not fully inside one free time slot.")
    return problems


def _exercise_problems(label: str, session: Session) -> list[str]:
    """Every exercise is on the allow-list with the listed activity type."""
    problems = []
    allowed = allowed_exercises()
    for exercise in session.exercises:
        quoted = exercise.name[:_MAX_QUOTED]
        match = allowed.get(normalize(exercise.name))
        if match is None:
            problems.append(f'{label}: "{quoted}" is not on the exercise list.')
        elif match[1] != exercise.activity_type:
            problems.append(
                f'{label}: "{match[0]}" is {match[1]}, not {exercise.activity_type}.'
            )
    return problems


def _when(moment: datetime) -> str:
    """A short day and time, e.g. "Mon 23 Nov 06:00"."""
    return moment.strftime("%a %d %b %H:%M")
