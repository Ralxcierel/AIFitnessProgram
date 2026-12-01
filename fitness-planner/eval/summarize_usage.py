"""Print a Markdown usage table from the model wrapper's JSONL log."""

import argparse
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
import json
import math
from pathlib import Path
import sys
from typing import Any, TypeVar

USAGE_LOG = Path(__file__).resolve().parent.parent / "logs" / "usage.jsonl"
NumberT = TypeVar("NumberT", int, float)


def add_known(total: NumberT | None, value: NumberT | None) -> NumberT | None:
    """A partial sum is unknown if any value is unknown."""
    return None if total is None or value is None else total + value


@dataclass
class Usage:
    calls: int = 0
    cached: int = 0
    retries: int = 0
    tokens_in: int | None = 0
    tokens_out: int | None = 0
    latency_ms: int = 0
    cost: float | None = 0.0

    def add(self, entry: dict[str, Any]) -> None:
        self.calls += 1
        self.retries += entry["feature"] == "plan_retry"
        self.latency_ms += entry["latency_ms"]
        if entry["cached"]:
            self.cached += 1
        else:
            self.tokens_in = add_known(self.tokens_in, entry.get("input_tokens"))
            self.tokens_out = add_known(self.tokens_out, entry.get("output_tokens"))
            self.cost = add_known(self.cost, entry.get("cost_usd"))

    def markdown(self, feature: str) -> str:
        feature = feature.replace("|", "\\|").replace("\n", " ").replace("\r", " ")
        cost = f"${self.cost:.8f}".rstrip("0").rstrip(".") if self.cost is not None else "—"
        tokens_in = "—" if self.tokens_in is None else str(self.tokens_in)
        tokens_out = "—" if self.tokens_out is None else str(self.tokens_out)
        return (
            f"| {feature} | {self.calls} | {self.cached} | {self.retries} | "
            f"{tokens_in} | {tokens_out} | {self.latency_ms} | {cost} |"
        )


def valid_entry(entry: object) -> bool:
    if not isinstance(entry, dict) or not isinstance(entry.get("feature"), str):
        return False
    if type(entry.get("cached")) is not bool or type(entry.get("latency_ms")) is not int:
        return False
    for key in ("input_tokens", "output_tokens"):
        value = entry.get(key)
        if value is not None and (type(value) is not int or value < 0):
            return False
    cost = entry.get("cost_usd")
    return cost is None or (type(cost) in (float, int) and 0 <= cost < math.inf)


def summarize(lines: Iterable[str]) -> str:
    by_feature: dict[str, Usage] = {}
    total = Usage()
    skipped = 0
    for line in lines:
        if not line.strip():
            continue
        try:
            entry = json.loads(line)
        except ValueError:
            entry = None
        if not valid_entry(entry):
            skipped += 1
            continue
        feature = "plan" if entry["feature"] == "plan_retry" else entry["feature"]
        by_feature.setdefault(feature, Usage()).add(entry)
        total.add(entry)

    table = [
        "| Feature | Calls | Cached | Plan retries | Input tokens | Output tokens | Total latency (ms) | Cost (USD) |",
        "|---|---:|---:|---:|---:|---:|---:|---:|",
        *(usage.markdown(feature) for feature, usage in sorted(by_feature.items())),
        total.markdown("Total"),
        "",
        "— indicates an unknown total. Cached calls add zero tokens and cost.",
    ]
    if skipped:
        table.append(f"Skipped {skipped} invalid log entries.")
    return "\n".join(table)


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--log", type=Path, default=USAGE_LOG, help="usage JSONL file")
    args = parser.parse_args(argv)
    try:
        with args.log.open(encoding="utf-8") as log:
            print(summarize(log))
    except FileNotFoundError:
        print("No usage log found. Run a model call to record usage first.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
