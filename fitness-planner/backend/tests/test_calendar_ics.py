"""Unit tests for .ics calendar parser and free-slot finder (Step B1)."""

from datetime import date, datetime, timezone
from pathlib import Path
import sys
from zoneinfo import ZoneInfo
import pytest

# Ensure fitness-planner root is on sys.path regardless of execution directory
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import calendar_ics
from backend.app.calendar_ics import FreeSlot, find_free_slots

FIXTURES_DIR = PROJECT_ROOT / "eval" / "fixtures"


@pytest.fixture
def empty_ics() -> str:
    with open(FIXTURES_DIR / "empty.ics", "r", encoding="utf-8") as f:
        return f.read()


@pytest.fixture
def normal_ics() -> str:
    with open(FIXTURES_DIR / "normal.ics", "r", encoding="utf-8") as f:
        return f.read()


@pytest.fixture
def packed_ics() -> str:
    with open(FIXTURES_DIR / "packed.ics", "r", encoding="utf-8") as f:
        return f.read()


@pytest.fixture
def utc_calendar_clock(monkeypatch: pytest.MonkeyPatch) -> None:
    def to_utc(value: datetime) -> datetime:
        return value.astimezone(timezone.utc).replace(tzinfo=None)

    monkeypatch.setattr(calendar_ics, "_local_datetime", to_utc)


def test_empty_calendar_returns_full_day_slots(empty_ics: str) -> None:
    """Empty calendar should return 7 full free slots (06:00 to 22:00 = 16 hours each)."""
    start_date = date(2026, 11, 23)
    slots = find_free_slots(empty_ics, start_date=start_date, days=7)

    assert len(slots) == 7
    for i, slot in enumerate(slots):
        expected_day = date(2026, 11, 23 + i)
        assert slot.start == datetime(expected_day.year, expected_day.month, expected_day.day, 6, 0)
        assert slot.end == datetime(expected_day.year, expected_day.month, expected_day.day, 22, 0)
        # Duration is 16 hours = 960 minutes
        duration_minutes = (slot.end - slot.start).total_seconds() / 60
        assert duration_minutes == 960


def test_normal_calendar_has_workday_and_weekend_slots(normal_ics: str) -> None:
    """Normal calendar has 9-12 and 13-17 busy blocks on Mon-Thu, and 9-12 and 13-16 on Fri."""
    start_date = date(2026, 11, 23)  # Monday
    slots = find_free_slots(normal_ics, start_date=start_date, days=7)

    # Monday slots expected:
    # 06:00-09:00 (3 hrs)
    # 12:00-13:00 (1 hr lunch >= 45m)
    # 17:00-22:00 (5 hrs)
    mon_slots = [s for s in slots if s.start.date() == start_date]
    assert len(mon_slots) == 3
    assert mon_slots[0].start == datetime(2026, 11, 23, 6, 0)
    assert mon_slots[0].end == datetime(2026, 11, 23, 9, 0)
    assert mon_slots[1].start == datetime(2026, 11, 23, 12, 0)
    assert mon_slots[1].end == datetime(2026, 11, 23, 13, 0)
    assert mon_slots[2].start == datetime(2026, 11, 23, 17, 0)
    assert mon_slots[2].end == datetime(2026, 11, 23, 22, 0)

    # Weekend (Sat 2026-11-28 and Sun 2026-11-29) should be completely free (06:00-22:00)
    sat_slots = [s for s in slots if s.start.date() == date(2026, 11, 28)]
    assert len(sat_slots) == 1
    assert sat_slots[0].start == datetime(2026, 11, 28, 6, 0)
    assert sat_slots[0].end == datetime(2026, 11, 28, 22, 0)


def test_packed_calendar_filters_short_gaps(packed_ics: str) -> None:
    """Packed calendar: Monday has a 30m gap (12:00-12:30 busy, but no free slot >= 45 min).

    Sunday has 21:00-22:00 (60m free slot >= 45 min).
    """
    start_date = date(2026, 11, 23)
    slots = find_free_slots(packed_ics, start_date=start_date, days=7)

    # Monday has 0 free slots because 06:00-12:00, 12:00-12:30, 12:30-17:00, 17:00-22:00 are busy
    mon_slots = [s for s in slots if s.start.date() == start_date]
    assert len(mon_slots) == 0

    # Tue-Sat are all-day marathons (06:00-22:00 busy) -> 0 slots
    for day in range(24, 29):
        day_slots = [s for s in slots if s.start.date() == date(2026, 11, day)]
        assert len(day_slots) == 0

    # Sunday has conference until 21:00, leaving 21:00-22:00 free (60m >= 45m)
    sun_slots = [s for s in slots if s.start.date() == date(2026, 11, 29)]
    assert len(sun_slots) == 1
    assert sun_slots[0].start == datetime(2026, 11, 29, 21, 0)
    assert sun_slots[0].end == datetime(2026, 11, 29, 22, 0)


def test_all_day_event_non_inclusive_end() -> None:
    """RFC 5545 all-day event on Monday (DTSTART:20261123, DTEND:20261124) must only occupy Monday."""
    ics_text = """BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Test//EN
BEGIN:VEVENT
UID:allday-mon@test
DTSTART;VALUE=DATE:20261123
DTEND;VALUE=DATE:20261124
SUMMARY:All-day Conference
END:VEVENT
END:VCALENDAR"""
    slots = find_free_slots(ics_text, start_date=date(2026, 11, 23), days=2)

    # Monday (2026-11-23) is fully occupied by the all-day event
    mon_slots = [s for s in slots if s.start.date() == date(2026, 11, 23)]
    assert len(mon_slots) == 0

    # Tuesday (2026-11-24) must be completely free (06:00 to 22:00)
    tue_slots = [s for s in slots if s.start.date() == date(2026, 11, 24)]
    assert len(tue_slots) == 1
    assert tue_slots[0].start == datetime(2026, 11, 24, 6, 0)
    assert tue_slots[0].end == datetime(2026, 11, 24, 22, 0)


def test_overlapping_and_adjacent_busy_events() -> None:
    """Overlapping events in raw ICS must be merged correctly without gaps."""
    ics_text = """BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Test//EN
BEGIN:VEVENT
UID:overlap-1@test
DTSTART:20261123T080000
DTEND:20261123T110000
SUMMARY:Event 1
END:VEVENT
BEGIN:VEVENT
UID:overlap-2@test
DTSTART:20261123T100000
DTEND:20261123T130000
SUMMARY:Overlapping Event 2
END:VEVENT
END:VCALENDAR"""
    slots = find_free_slots(ics_text, start_date=date(2026, 11, 23), days=1)
    # Day window: 06:00 to 22:00. Busy: 08:00 to 13:00.
    # Expected free slots: 06:00-08:00 (120m) and 13:00-22:00 (540m).
    assert len(slots) == 2
    assert slots[0].start == datetime(2026, 11, 23, 6, 0)
    assert slots[0].end == datetime(2026, 11, 23, 8, 0)
    assert slots[1].start == datetime(2026, 11, 23, 13, 0)
    assert slots[1].end == datetime(2026, 11, 23, 22, 0)


def test_invalid_ics_raises_value_error() -> None:
    """Invalid ics syntax should raise a clear ValueError."""
    with pytest.raises(ValueError, match="Invalid .ics calendar format"):
        find_free_slots("INVALID ICS CONTENT THAT CANNOT BE PARSED")


def test_recurring_events_from_before_the_window_respect_exceptions() -> None:
    calendar = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:synthetic-series
DTSTART:20261116T180000
DTEND:20261116T190000
RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE
EXDATE:20261124T180000
RDATE;VALUE=PERIOD:20261126T120000/20261126T140000
END:VEVENT
BEGIN:VEVENT
UID:synthetic-series
RECURRENCE-ID:20261125T180000
DTSTART:20261125T090000
DTEND:20261125T100000
END:VEVENT
END:VCALENDAR"""
    slots = find_free_slots(calendar, start_date=date(2026, 11, 23), days=4)

    assert [
        (slot.start.day, slot.start.hour, slot.end.hour) for slot in slots
    ] == [
        (23, 6, 18), (23, 19, 22),
        (24, 6, 22),
        (25, 6, 9), (25, 10, 22),
        (26, 6, 12), (26, 14, 22),
    ]


def test_recurring_all_day_event_can_start_before_the_window() -> None:
    calendar = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:synthetic-all-day
DTSTART;VALUE=DATE:20261115
DTEND;VALUE=DATE:20261117
RRULE:FREQ=WEEKLY;COUNT=2
END:VEVENT
END:VCALENDAR"""
    slots = find_free_slots(calendar, start_date=date(2026, 11, 23), days=2)

    assert len(slots) == 1
    assert slots[0].start == datetime(2026, 11, 24, 6)
    assert slots[0].end == datetime(2026, 11, 24, 22)


def test_recurring_event_keeps_its_time_zone_across_clock_changes(
    utc_calendar_clock: None,
) -> None:
    calendar = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:synthetic-time-zone
DTSTART;TZID=America/New_York:20261026T120000
DTEND;TZID=America/New_York:20261026T130000
RRULE:FREQ=WEEKLY
END:VEVENT
END:VCALENDAR"""
    event_zone = ZoneInfo("America/New_York")
    start = datetime(2026, 11, 2, 12, tzinfo=event_zone).astimezone(timezone.utc)
    end = datetime(2026, 11, 2, 13, tzinfo=event_zone).astimezone(timezone.utc)
    slots = find_free_slots(calendar, start_date=start.date(), days=2)

    assert slots[0].end == start.replace(tzinfo=None)
    assert slots[1].start == end.replace(tzinfo=None)


def test_recurring_timed_end_keeps_elapsed_duration_across_clock_changes(
    utc_calendar_clock: None,
) -> None:
    calendar = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:synthetic-duration
DTSTART;TZID=America/New_York:20261101T003000
DTEND;TZID=America/New_York:20261101T073000
RRULE:FREQ=WEEKLY
END:VEVENT
END:VCALENDAR"""
    # The first event lasts eight elapsed hours because the clock falls back.
    end = datetime(2026, 11, 8, 8, 30, tzinfo=ZoneInfo("America/New_York"))
    local_end = end.astimezone(timezone.utc).replace(tzinfo=None)
    slots = find_free_slots(calendar, start_date=local_end.date(), days=2)

    assert any(slot.start == local_end for slot in slots)


def test_range_edit_can_move_an_occurrence_from_after_the_window() -> None:
    calendar = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:weekly
DTSTART:20261116T180000
DTEND:20261116T190000
RRULE:FREQ=WEEKLY
END:VEVENT
BEGIN:VEVENT
UID:weekly
RECURRENCE-ID;RANGE=THISANDFUTURE:20261123T180000
DTSTART:20261122T090000
DTEND:20261122T110000
END:VEVENT
END:VCALENDAR"""
    slots = find_free_slots(calendar, start_date=date(2026, 11, 29), days=1)

    assert [(slot.start.day, slot.start.hour, slot.end.hour) for slot in slots] == [
        (29, 6, 9), (29, 11, 22),
    ]


def test_later_range_edits_and_single_overrides_use_the_original_series_dates() -> None:
    calendar = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:daily
DTSTART:20261123T180000
DTEND:20261123T190000
RRULE:FREQ=DAILY;COUNT=6
END:VEVENT
BEGIN:VEVENT
UID:daily
RECURRENCE-ID;RANGE=THISANDFUTURE:20261126T180000
DTSTART:20261126T190000
DTEND:20261126T200000
END:VEVENT
BEGIN:VEVENT
UID:daily
RECURRENCE-ID:20261125T180000
DTSTART:20261125T120000
DTEND:20261125T130000
END:VEVENT
BEGIN:VEVENT
UID:daily
RECURRENCE-ID;RANGE=THISANDFUTURE:20261124T180000
DTSTART:20261124T090000
DTEND:20261124T110000
END:VEVENT
END:VCALENDAR"""
    slots = find_free_slots(calendar, start_date=date(2026, 11, 23), days=6)

    assert [(slot.start.day, slot.start.hour, slot.end.hour) for slot in slots] == [
        (23, 6, 18), (23, 19, 22),
        (24, 6, 9), (24, 11, 22),
        (25, 6, 12), (25, 13, 22),
        (26, 6, 19), (26, 20, 22),
        (27, 6, 19), (27, 20, 22),
        (28, 6, 19), (28, 20, 22),
    ]


def test_range_cancellation_removes_the_current_and_following_events() -> None:
    calendar = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:cancelled-series
DTSTART;VALUE=DATE:20261123
RRULE:FREQ=DAILY
END:VEVENT
BEGIN:VEVENT
UID:cancelled-series
RECURRENCE-ID;VALUE=DATE;RANGE=THISANDFUTURE:20261124
STATUS:CANCELLED
END:VEVENT
END:VCALENDAR"""
    slots = find_free_slots(calendar, start_date=date(2026, 11, 23), days=3)

    assert [slot.start.day for slot in slots] == [24, 25]


@pytest.mark.parametrize(("anchor_end", "next_end"), [(10, 12), (11, 11)])
def test_range_edit_changes_period_duration_only_if_anchor_duration_changed(
    anchor_end: int, next_end: int
) -> None:
    calendar = f"""BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:with-period
DTSTART:20261123T080000
DTEND:20261123T090000
RRULE:FREQ=DAILY
RDATE;VALUE=PERIOD:20261126T080000/20261126T110000
END:VEVENT
BEGIN:VEVENT
UID:with-period
RECURRENCE-ID;RANGE=THISANDFUTURE:20261124T080000
DTSTART:20261124T090000
DTEND:20261124T{anchor_end:02d}0000
END:VEVENT
END:VCALENDAR"""
    slots = find_free_slots(calendar, start_date=date(2026, 11, 26), days=1)

    assert [(slot.start.hour, slot.end.hour) for slot in slots] == [(6, 9), (next_end, 22)]


def test_range_edit_preserves_period_when_same_length_uses_duration_property(
    utc_calendar_clock: None,
) -> None:
    calendar = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:utc-period
DTSTART:20261123T170000Z
DTEND:20261123T180000Z
RRULE:FREQ=DAILY
RDATE;VALUE=PERIOD:20261126T170000Z/20261126T200000Z
END:VEVENT
BEGIN:VEVENT
UID:utc-period
RECURRENCE-ID;RANGE=THISANDFUTURE:20261124T170000Z
DTSTART:20261124T180000Z
DURATION:PT1H
END:VEVENT
END:VCALENDAR"""
    slots = find_free_slots(calendar, start_date=date(2026, 11, 26), days=1)

    assert [(slot.start.hour, slot.end.hour) for slot in slots] == [(6, 18), (21, 22)]
