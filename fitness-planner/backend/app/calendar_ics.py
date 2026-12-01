"""Calendar parser and free-slot finder for Fitness Planner.

Parses iCalendar (.ics) files and identifies free time slots between
configurable daily operating hours (defaults: 06:00 to 22:00, >= 45 minutes)
over an expanded 7-day period.

Course rules: Only free time slots reach the LLM — event titles, summaries,
and descriptions are explicitly stripped and never returned.
"""

from bisect import bisect_right
from collections.abc import Iterator
from dataclasses import dataclass, replace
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
    event: icalendar.Event, start: datetime, window_end: datetime, advance: timedelta
) -> Iterator[datetime]:
    """Expand recurrence rules through the end of the requested window."""
    rules = event.get("RRULE", [])
    stop = window_end.astimezone(start.tzinfo) if start.tzinfo else window_end
    stop += advance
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


def _interval_duration(start: datetime, end: datetime) -> tuple[timedelta, bool]:
    if start.tzinfo is not None and end.tzinfo is not None:
        return end.astimezone(timezone.utc) - start.astimezone(timezone.utc), True
    return end - start, False


def _event_duration(
    event: icalendar.Event, original_start: datetime | date
) -> tuple[timedelta, bool]:
    """Return the event's length and whether it is measured in elapsed time."""
    if event.get("DTEND") is not None:
        start = _event_datetime(original_start)
        end = _event_datetime(event.decoded("DTEND"))
        return _interval_duration(start, end)
    if event.get("DURATION") is not None:
        return event.decoded("DURATION"), False
    return (timedelta(hours=1) if isinstance(original_start, datetime) else timedelta(days=1)), False


@dataclass(frozen=True)
class _RangeEdit:
    anchor: datetime
    shift: timedelta
    duration: tuple[timedelta, bool] | None
    cancelled: bool = False


def _range_edit(event: icalendar.Event, series_start: datetime) -> _RangeEdit:
    """The change from the original occurrence, measured on the series' clock."""
    original = _event_datetime(event.decoded("RECURRENCE-ID"))
    anchor = _local_datetime(original)
    if event.get("STATUS") == "CANCELLED":
        return _RangeEdit(anchor, timedelta(0), None, cancelled=True)
    if event.get("DTSTART") is None:
        raise ValueError("A calendar range edit requires a start time.")
    original_start = event.decoded("DTSTART")
    adjusted = _event_datetime(original_start)
    if series_start.tzinfo is not None and original.tzinfo is not None and adjusted.tzinfo is not None:
        original = original.astimezone(series_start.tzinfo)
        adjusted = adjusted.astimezone(series_start.tzinfo)
    return _RangeEdit(anchor, adjusted - original, _event_duration(event, original_start))


def _range_edits(
    events: list[icalendar.Event],
    start: datetime,
    duration: tuple[timedelta, bool],
    added_dates: dict[datetime, tuple[timedelta, bool]],
) -> list[_RangeEdit]:
    dates_by_anchor = {_local_datetime(day): length for day, length in added_dates.items()}
    edits = sorted((_range_edit(event, start) for event in events), key=lambda edit: edit.anchor)
    duration_override = None
    effective_edits = []
    for edit in edits:
        if edit.cancelled:
            effective_edits.append(edit)
            continue
        original_duration = duration_override or dates_by_anchor.get(edit.anchor, duration)
        # An end time and an explicit DURATION can express the same length.
        if edit.duration is not None and edit.duration[0] != original_duration[0]:
            duration_override = edit.duration
        # A start-only move preserves the duration of individual occurrences.
        effective_edits.append(replace(edit, duration=duration_override))
    return effective_edits


def _busy_intervals(
    calendar: icalendar.Calendar, window_start: datetime, window_end: datetime
) -> Iterator[tuple[datetime, datetime]]:
    events = calendar.walk("VEVENT")
    replacements: dict[str, set[datetime]] = {}
    ranged: dict[str, list[icalendar.Event]] = {}
    for event in events:
        recurrence_id = event.get("RECURRENCE-ID")
        if recurrence_id is not None:
            uid = str(event.get("UID", ""))
            original = _local_datetime(_event_datetime(recurrence_id.dt))
            replacements.setdefault(uid, set()).add(original)
            if str(recurrence_id.params.get("RANGE", "")).upper() == "THISANDFUTURE":
                ranged.setdefault(uid, []).append(event)

    for event in events:
        if event.get("DTSTART") is None or event.get("STATUS") == "CANCELLED":
            continue
        original_start = event.decoded("DTSTART")
        start = _event_datetime(original_start)
        duration = _event_duration(event, original_start)

        added_dates: dict[datetime, tuple[timedelta, bool]] = {}
        for value in _event_dates(event, "RDATE"):
            if isinstance(value, tuple):
                period_start, period_end = value
                added_dates[period_start] = (
                    (period_end, False)
                    if isinstance(period_end, timedelta)
                    else _interval_duration(period_start, period_end)
                )
            else:
                added_dates[_event_datetime(value)] = duration

        excluded = {
            _local_datetime(_event_datetime(value)) for value in _event_dates(event, "EXDATE")
        }
        range_edits: list[_RangeEdit] = []
        if event.get("RECURRENCE-ID") is None:
            uid = str(event.get("UID", ""))
            excluded.update(replacements.get(uid, ()))
            if uid in ranged:
                range_edits = _range_edits(ranged[uid], start, duration, added_dates)
        anchors = [edit.anchor for edit in range_edits]
        # An occurrence shifted earlier might start outside the window in the original series.
        advance = -min((timedelta(0), *(edit.shift for edit in range_edits)))

        occurrences = {start: duration}
        for occurrence in _rule_starts(event, start, window_end, advance):
            if range_edits or _local_datetime(_occurrence_end(occurrence, *duration)) > window_start:
                occurrences[occurrence] = duration
        occurrences.update(added_dates)

        for occurrence, length in occurrences.items():
            busy_start = _local_datetime(occurrence)
            if busy_start in excluded:
                continue
            # The latest range edit is selected by the original recurrence ID.
            index = bisect_right(anchors, busy_start) - 1
            if index >= 0:
                edit = range_edits[index]
                if edit.cancelled:
                    continue
                occurrence += edit.shift
                length = edit.duration or length
                busy_start = _local_datetime(occurrence)
            busy_end = _local_datetime(_occurrence_end(occurrence, *length))
            if busy_start < busy_end and busy_end > window_start and busy_start < window_end:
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
