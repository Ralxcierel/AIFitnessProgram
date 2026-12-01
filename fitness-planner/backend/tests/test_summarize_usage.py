"""Offline tests for the usage summary using synthetic JSONL."""

import json
from pathlib import Path
import sys

import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from eval import summarize_usage


def usage_line(
    feature: str, *, cached: bool = False, tokens_in: int | None = 100,
    cost: float | None = 0.002
) -> str:
    return json.dumps({
        "feature": feature,
        "cached": cached,
        "input_tokens": tokens_in,
        "output_tokens": 25,
        "latency_ms": 0 if cached else 50,
        "cost_usd": cost,
        "extra_data": "do not show this in the summary",
    })


def test_totals_group_plan_retries_and_exclude_cached_tokens() -> None:
    table = summarize_usage.summarize([
        usage_line("profile"),
        usage_line("plan"),
        usage_line("plan_retry"),
        usage_line("plan", cached=True, tokens_in=None, cost=None),
    ])

    assert "| plan | 3 | 1 | 1 | 200 | 50 | 100 | $0.004 |" in table
    assert "| profile | 1 | 0 | 0 | 100 | 25 | 50 | $0.002 |" in table
    assert "| Total | 4 | 1 | 1 | 300 | 75 | 150 | $0.006 |" in table
    assert "do not show this" not in table


def test_cli_reports_unknown_totals_and_counts_bad_lines(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    log = tmp_path / "usage.jsonl"
    log.write_text("\n".join([
        usage_line("plan"),
        usage_line("profile", tokens_in=None, cost=None),
        "{",
        '{"feature": "plan", "cached": false, "latency_ms": "50"}',
        "",
    ]), encoding="utf-8")

    assert summarize_usage.main(["--log", str(log)]) == 0
    table = capsys.readouterr().out
    assert "| plan | 1 | 0 | 0 | 100 | 25 | 50 | $0.002 |" in table
    assert "| profile | 1 | 0 | 0 | — | 25 | 50 | — |" in table
    assert "| Total | 2 | 0 | 0 | — | 50 | 100 | — |" in table
    assert "Skipped 2 invalid log entries." in table


def test_missing_log_does_not_present_zero_as_measured_usage(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert summarize_usage.main(["--log", str(tmp_path / "missing.jsonl")]) == 1
    output = capsys.readouterr()
    assert output.out == ""
    assert "No usage log found" in output.err
