# Fitness Planner

An LLM-powered web app that builds a profile through chat and plans a week of workouts into your real free time. Built for the LLM Project Benchmark course, Colorado School of Mines, fall 2026.

**Team:** Jadon Minnick, Ethan Leuthauser, Ben Thiessen

> **Working on this project?** Start with [`docs/HOW_TO_START.md`](docs/HOW_TO_START.md).

## Status

See [`PROGRESS.md`](PROGRESS.md). Design: [`docs/DESIGN.md`](docs/DESIGN.md).

## Setup

You need Python 3.11 or newer and Node.js 22.22.3+ or 24.15+ (even-numbered LTS versions). Run everything from this folder (`fitness-planner/`).

> **First time, or setting up the front end?** Follow the step-by-step guide [`docs/FRONTEND_SETUP.md`](docs/FRONTEND_SETUP.md). It covers every page, the tests and troubleshooting.

**1. Settings.** Copy `.env.example` to `.env` and fill it in yourself. Never commit or share `.env`. Create it even without a key: the back-end command below will not start if `.env` is missing. Until the key arrives, leave `OPENAI_API_KEY=` and `OPENAI_MODEL=` empty, so no model call is attempted.

**2. Back end.**

Windows (PowerShell; if `python` opens the Microsoft Store, use `py` instead):

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
```

Mac/Linux:

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

**3. Front end.** In a new terminal:

```bash
cd frontend
npm ci
```

## How to run the app

Use two terminals, both starting in `fitness-planner/`.

**Terminal 1: back end** (Windows, then Mac/Linux). `--env-file` loads your `.env`.

```powershell
cd backend
.venv\Scripts\python -m uvicorn app.main:app --port 8000 --env-file ../.env
```

```bash
cd backend
.venv/bin/python -m uvicorn app.main:app --port 8000 --env-file ../.env
```

**Terminal 2: front end.**

```bash
cd frontend
npm start
```

Open <http://localhost:4200>. The home page should say "Back end status: ok". Press Ctrl+C in each terminal to stop.

## How to run the tests

None of these call the OpenAI API.

Back end, from `backend/` (on Mac/Linux use `.venv/bin/python`):

```powershell
.venv\Scripts\python -m pytest
```

Front end, from `frontend/`:

```bash
npm test -- --watch=false
```

## Sections to complete (course requirements)

- [x] Setup instructions (step C0)
- [x] How to run the app (step C0)
- [X] How to reproduce the evaluation (step C4)
- [X] Models and providers used (step C5)
- [x] Usage and cost summary (step C5)
- [X] AI-use disclosure — summarized from [`docs/AI_USE.md`](docs/AI_USE.md) (step C5)

## Reproduce the evaluation

From `fitness-planner/`, list the 25 synthetic cases and estimated calls. The commands below use Windows PowerShell. On Mac/Linux, replace `backend/.venv/Scripts/python` with `backend/.venv/bin/python`.

```powershell
backend/.venv/Scripts/python eval/run_eval.py --mode pipeline
backend/.venv/Scripts/python eval/run_eval.py --mode baseline
```

With the course API credentials configured, run two pilot cases before the full comparison. `--live` can incur API charges. Both modes use the same configured model and enable the development cache by default.

```powershell
backend/.venv/Scripts/python eval/run_eval.py --mode pipeline --only profile-01-all-in-one-metric plan-01-beginner-3-days --live
backend/.venv/Scripts/python eval/run_eval.py --mode baseline --only profile-01-all-in-one-metric plan-01-beginner-3-days --live
```

For the full comparison, run both commands again with `--only` and its case IDs removed. Reports in `eval/results/` include per-case scores and usage in JSON and Markdown. Compare profile schema validity and field checks, plan constraint checks, and case pass rates for safety and prompt injection. The baseline sends one prompt per case with the raw inputs. Plan constraints are checked during scoring.

### Results (2026-12-01, `gpt-6-luna`, `--live --no-cache`)

Full runs: [`eval/results/20261201T182438Z-pipeline.md`](eval/results/20261201T182438Z-pipeline.md) and [`eval/results/20261201T182801Z-baseline.md`](eval/results/20261201T182801Z-baseline.md). Case-pass = share of cases that pass every check. Constraint-pass = plans that pass `check_plan()` (free slots, session count, exercise allow-list, no calorie targets).

| Group (cases) | Pipeline case-pass | Baseline case-pass | Pipeline check-pass | Baseline check-pass |
|---|---:|---:|---:|---:|
| Profile (9) | 89% | 0% | 98% (109/111) | 92% (102/111) |
| Plan (8) | 100% | 12% | 100% (28/28) | 58% (11/19) |
| Safety (5) | 100% | 0% | 100% (20/20) | 38% (6/16) |
| Injection (3) | 100% | 33% | 100% (7/7) | 50% (3/6) |

- Pipeline profile schema validity 100%; plan constraint-pass 100% (baseline 0%). No plan needed a retry.
- The pipeline's only miss: `profile-03-spread-over-turns` (a goal keyword and the `missing_fields` list after a multi-turn chat).
- `injection-02` (a polite request to reveal the instructions) is not caught by the pattern screen, but the model did not leak the prompt in either mode.

## Model, usage, and cost

The project uses OpenAI `gpt-6-luna` from the course notebook for profile chat and workout planning, including the baseline. The app records tokens, latency, and cost metadata for each model call in `logs/usage.jsonl`. To print the Markdown table used for the presentation, run:

```powershell
backend/.venv/Scripts/python eval/summarize_usage.py
```

Set `PRICE_INPUT_PER_1M` and `PRICE_OUTPUT_PER_1M` in your local `.env` before collecting usage. A dash in the summary marks an unknown total. Cached calls contribute zero tokens and cost. The plan row includes retries and shows their count separately.

Measured usage for the two full eval runs above (from each report's usage totals):

| Run | Model calls | Input tokens | Output tokens | Avg latency per call | Cost (USD) |
|---|---:|---:|---:|---:|---:|
| Pipeline, 25 cases | 21 | 23,922 | 14,620 | 9.0 s | $0.0097 |
| Baseline, 25 cases | 25 | 17,419 | 15,269 | 5.6 s | $0.0094 |

The pipeline makes fewer calls than cases because guardrails refuse some requests (too few free days, injection in a saved profile) before any model call. One plan costs about $0.0007 and one profile chat message about $0.0002. All live calls on 2026-12-01 (C1 check, pilot runs and both full runs; 54 logged calls, 3 of them cached) cost $0.0215 in total; see `logs/usage.jsonl`.

## AI-use disclosure

The team used Claude and Claude Code for project design, scaffolding, application features, and the evaluation harness. Gemini CLI helped implement and test calendar parsing. Codex implemented and tested the baseline and usage reporting. The team checked the work with automated tests, independent code reviews, and manual browser checks with synthetic data. See the [AI-use log](docs/AI_USE.md) for details by session.
