"""Calendar parser and free-slot finder for Fitness Planner.

Parses iCalendar (.ics) files and identifies free time slots between
configurable daily operating hours (defaults: 06:00 to 22:00, >= 45 minutes)
over an expanded 7-day period.

Course rules: Only free time slots reach the LLM — event titles, summaries,
and descriptions are explicitly stripped and never returned.
"""

from collections.abc import Iterator
from datetime import date, datetime, time, timedelta, timezone

import icalendar
from dateutil.rrule import rrulestr

from .schemas import FreeSlot


def _event_datetime(value: datetime | date) -> datetime:
    """Keep the event's time zone for recurrence and convert all-day dates."""
    if isinstance(value, datetime):
        return value
    return datetime.combine(value, time.min)


def _local_datetime(value: datetime) -> datetime:
    """Convert aware timestamps to the same local clock as the planning window."""
    return value.astimezone().replace(tzinfo=None) if value.tzinfo is not None else value


def _event_dates(
    event: icalendar.Event, name: str
) -> Iterator[datetime | date | tuple[datetime, datetime | timedelta]]:
    """Read repeated date-list properties (EXDATE or RDATE)."""
    values = event.get(name, [])
    for value in values if isinstance(values, list) else [values]:
        for item in value.dts:
            yield item.dt


def _rule_starts(
    event: icalendar.Event, start: datetime, window_end: datetime
) -> Iterator[datetime]:
    """Expand recurrence rules through the end of the requested window."""
    rules = event.get("RRULE", [])
    stop = window_end.astimezone(start.tzinfo) if start.tzinfo else window_end
    for rule in rules if isinstance(rules, list) else [rules]:
        if start >= stop:
            continue
        occurrences = rrulestr(rule.to_ical().decode("ascii"), dtstart=start)
        for index, occurrence in enumerate(occurrences):
            if occurrence >= stop:
                break
            if index >= 100_000:
                raise ValueError("Calendar recurrence has too many occurrences.")
            yield occurrence


def _occurrence_end(
    start: datetime, duration: timedelta, exact_duration: bool
) -> datetime:
    # Explicit timed DTEND repeats its elapsed duration. DURATION and all-day
    # events use calendar time in the event's own time zone.
    if exact_duration:
        start = start.astimezone(timezone.utc)
    return start + duration


def _busy_intervals(
    calendar: icalendar.Calendar, window_start: datetime, window_end: datetime
) -> Iterator[tuple[datetime, datetime]]:
    events = calendar.walk("VEVENT")
    replacements: dict[str, set[datetime]] = {}
    for event in events:
        recurrence_id = event.get("RECURRENCE-ID")
        if recurrence_id is not None:
            original = _local_datetime(_event_datetime(recurrence_id.dt))
            replacements.setdefault(str(event.get("UID", "")), set()).add(original)

    for event in events:
        if event.get("DTSTART") is None or event.get("STATUS") == "CANCELLED":
            continue
        original_start = event.decoded("DTSTART")
        start = _event_datetime(original_start)
        exact_duration = False
        if event.get("DTEND") is not None:
            end = _event_datetime(event.decoded("DTEND"))
            exact_duration = start.tzinfo is not None and end.tzinfo is not None
            if exact_duration:
                duration = end.astimezone(timezone.utc) - start.astimezone(timezone.utc)
            else:
                duration = end - start
        elif event.get("DURATION") is not None:
            duration = event.decoded("DURATION")
        else:
            duration = timedelta(hours=1) if isinstance(original_start, datetime) else timedelta(days=1)

        excluded = {
            _local_datetime(_event_datetime(value)) for value in _event_dates(event, "EXDATE")
        }
        if event.get("RECURRENCE-ID") is None:
            excluded.update(replacements.get(str(event.get("UID", "")), ()))

        occurrences = {start: _occurrence_end(start, duration, exact_duration)}
        for occurrence in _rule_starts(event, start, window_end):
            end = _occurrence_end(occurrence, duration, exact_duration)
            if _local_datetime(end) > window_start:
                occurrences[occurrence] = end
        for value in _event_dates(event, "RDATE"):
            if isinstance(value, tuple):
                period_start, period_end = value
                occurrences[period_start] = (
                    period_start + period_end if isinstance(period_end, timedelta) else period_end
                )
            else:
                occurrence = _event_datetime(value)
                occurrences[occurrence] = _occurrence_end(occurrence, duration, exact_duration)

        for occurrence, end in occurrences.items():
            busy_start = _local_datetime(occurrence)
            busy_end = _local_datetime(end)
            if busy_start not in excluded and busy_start < busy_end:
                if busy_end > window_start and busy_start < window_end:
                    yield busy_start, busy_end


def _merge_intervals(intervals: list[tuple[datetime, datetime]]) -> list[tuple[datetime, datetime]]:
    """Merge overlapping or contiguous time intervals."""
    if not intervals:
        return []
    sorted_intervals = sorted(intervals, key=lambda x: (x[0], x[1]))
    merged: list[tuple[datetime, datetime]] = [sorted_intervals[0]]

    for current_start, current_end in sorted_intervals[1:]:
        last_start, last_end = merged[-1]
        if current_start <= last_end:
            # Overlapping or contiguous; extend end if needed
            merged[-1] = (last_start, max(last_end, current_end))
        else:
            merged.append((current_start, current_end))
    return merged


def find_free_slots(
    ics_content: str | bytes,
    start_date: date | None = None,
    days: int = 7,
    min_minutes: int = 45,
    day_start_hour: int = 6,
    day_end_hour: int = 22,
) -> list[FreeSlot]:
    """Parse .ics calendar and return free time slots of at least min_minutes.

    Args:
        ics_content: Raw .ics file contents as string or bytes.
        start_date: Starting calendar date (defaults to date.today()).
        days: Number of consecutive days to inspect (default: 7).
        min_minutes: Minimum duration in minutes for a free slot (default: 45).
        day_start_hour: Daily window start hour (default: 6 -> 06:00).
        day_end_hour: Daily window end hour (default: 22 -> 22:00).

    Returns:
        List of FreeSlot objects, each with start and end datetime.
    """
    if start_date is None:
        start_date = date.today()

    if isinstance(ics_content, str):
        ics_bytes = ics_content.encode("utf-8")
    else:
        ics_bytes = ics_content

    if not ics_bytes.strip():
        # Treat completely empty file/string as no busy events
        cal = icalendar.Calendar()
    else:
        try:
            cal = icalendar.Calendar.from_ical(ics_bytes)
        except Exception as err:
            raise ValueError(f"Invalid .ics calendar format: {err}") from err

    window_start = datetime.combine(start_date, time.min)
    window_end = window_start + timedelta(days=days)
    try:
        merged_busy = _merge_intervals(list(_busy_intervals(cal, window_start, window_end)))
    except (TypeError, AttributeError, OverflowError) as err:
        raise ValueError("Invalid .ics event or recurrence.") from err

    free_slots: list[FreeSlot] = []
    min_duration = timedelta(minutes=min_minutes)

    # Process day by day over the window
    for day_offset in range(days):
        current_day = start_date + timedelta(days=day_offset)
        window_start = datetime.combine(current_day, time(day_start_hour, 0))
        window_end = datetime.combine(current_day, time(day_end_hour, 0))

        # Filter busy intervals that overlap with this day's active window
        day_busy: list[tuple[datetime, datetime]] = []
        for b_start, b_end in merged_busy:
            if b_end <= window_start or b_start >= window_end:
                continue
            # Clip busy interval to day window
            clipped_start = max(b_start, window_start)
            clipped_end = min(b_end, window_end)
            if clipped_end > clipped_start:
                day_busy.append((clipped_start, clipped_end))

        day_busy = _merge_intervals(day_busy)

        # Invert day_busy to find free intervals
        cursor = window_start
        for b_start, b_end in day_busy:
            if b_start > cursor:
                gap = b_start - cursor
                if gap >= min_duration:
                    free_slots.append(FreeSlot(start=cursor, end=b_start))
            cursor = max(cursor, b_end)

        # Check tail interval after last busy block
        if window_end > cursor:
            gap = window_end - cursor
            if gap >= min_duration:
                free_slots.append(FreeSlot(start=cursor, end=window_end))

    return free_slots
