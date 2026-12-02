# PROGRESS.md — Live project status and session handoff

Agents: read this at `/start`, update the step status as you finish each step, and complete every section at `/wrapup` (AGENTS.md section 5). Newest entries go at the top of each log. Do not delete history.

---

## Current phase

**Phase 3 — Evaluation done; Phase 4 — Polish and video next** (video due Dec 2).

**State on 2026-12-01 (Ben):** `ui-updates` (Ethan, Nov 29) merged into `main` by fast-forward and the branch deleted. API key in `.env`. C1 live call passed. The pilot found a time-zone bug (the model tags local times "+00:00"; `to_local()` converted 07:00 to midnight Mountain time, so every plan failed). Fixed in `plan.py`. Full eval run live with `--no-cache`: pipeline 24/25 cases fully pass (profile 89%, plan, safety and injection 100%); baseline profile 0%, plan 12%, safety 0%, injection 33%. 54 logged calls cost $0.0215 in total. README results and cost tables filled in. 598 backend and 89 frontend tests pass.

**State on 2026-11-26 (end of Ben's second session):** every step of Phases 0–2 is **built**, and Phase 3 is built except C5: C0, C2, A2, A3, A4, B1, B2, B3, B4, C3 done; A5, B5 cases written; C4 harness + all 25 eval cases done. **Nothing has been run against the real model yet** (no API key): C1's live call, the A1 prompt, the plan prompt, and every eval case are untested on `gpt-6-luna`. So Phases 0–2 are not formally complete, and Phase 3 still needs C5 and a live eval run. With Ben's OK, Phase 3 work started offline anyway. The demo video is due **Dec 2**.

**Offline verification on 2026-11-29:** 598 backend tests and 81 frontend tests passed, and the production frontend build succeeded. C5's baseline, usage tool, and README instructions are implemented. B1 expands repeating events and applies edits marked for future occurrences. C1 reports incomplete responses and usage-log write failures through the app's model-error handler. C3 screens saved-profile text before both chat and plan calls. B3 checks plan notes and session focus for explicit calorie or weight-loss targets. Git ignore checks passed for local environment files, cached responses, and the tracked example. Live validation and measured results remain pending.

**A3/A4/B4 UI update:** Profile and workout log fields and action buttons use PrimeNG 21. A styled calendar button opens the browser's file picker, and the existing 200 KB upload limit still applies. Page titles sit closer to the first section, and an empty Plan status takes up no space. All 81 frontend tests passed. The production build succeeded with a bundle-size warning.

**A3/A4 input validation:** Numeric fields reject letters, signs, and exponent notation, and decimal fields allow a decimal point. The workout date field accepts the last five calendar years through today, inclusive. All 86 frontend tests passed. The production build succeeded with a bundle-size warning.

**B4 calendar chooser:** PrimeNG 21 FileUpload uses an advanced template with a drop zone, file preview, size meter, and Choose, Upload, and Clear controls. The existing calendar service runs after Upload, with one `.ics` file up to 200 KB. All 89 frontend tests passed. The production build succeeded with a bundle-size warning.

**A4 Home and Log (2026-12-02):** The saved name appears at the right of the navigation bar. Home shows weight, height, today's split session, and a scrollable personal-bests table styled like Log. Home no longer displays backend health. The chart uses the highest estimated 1-rep max per date, with dotted lines across gaps in the log. Log displays the saved week's sessions, exercises, sets, and reps below the entry form. All 90 frontend tests passed, and the production build succeeded with the initial bundle-size warning.

**A4 workout history (2026-12-02):** History rows can be edited in the workout form or deleted after confirmation. The two new log endpoints update or delete one entry by its saved ID. The app refreshes History and Personal bests after each successful change. All 634 backend and 94 frontend tests passed. The production build succeeded with the initial bundle-size warning.

**B4 calendar styling (2026-12-02):** The calendar uploader uses the same black and charcoal gradient as the Log panels, with labeled Choose, Upload, and Clear buttons. The page background uses a neutral charcoal gradient. All 94 frontend tests passed, and the production build succeeded with the initial bundle-size warning.

**A4 exercise groups and action controls (2026-12-02):** Log groups exercises under In Plan and Out of Plan using the saved weekly plan. Fields use solid charcoal, and app actions use local Material icons with keyboard and pointer tooltips. Green indicates positive actions and red indicates cancelling or deleting. The three calendar upload controls keep their labels and styling. All 94 frontend tests passed, and the production build succeeded with the initial bundle-size warning.

**A3/A4 imperial units (2026-12-02):** Profile accepts feet, inches, and pounds. Home and Log show pounds for workout weights, personal bests, and chart values. Existing saved measurements retain their original precision when unchanged. The API and SQLite still use centimeters and kilograms. Profile chat is instructed to reply in imperial units. All 634 backend and 95 frontend tests passed, and the production build succeeded with the initial bundle-size warning.

**B4 Plan controls (2026-12-02):** Plan submission matches Profile's send button. Calendar Choose and Upload use the shared green action color, and Clear uses the shared red action color. All 95 frontend tests passed, and the production build succeeded with the initial bundle-size warning.

## Next up

1. ~~Run `backend\.venv\Scripts\python.exe -m pytest` (in `backend/`) and `npm test -- --watch=false` (in `frontend/`) in a normal terminal to verify tests pass (they could not run/complete in the Linux sandbox on 2026-12-01).~~ Done 2026-12-01 by Ben on Windows after merging Jadon's branch: 631 back-end and 89 front-end tests passed.
2. **Phase 4 (after the human confirms the phase gate):** run the browser demo flow with a synthetic persona — start both servers, `/profile` chat → `/plan` upload `eval/fixtures/normal.ics` → "Make my plan" → `/log`. This is the first time a real plan is seen in the browser. Then record the captioned 3–5 min video (no personal data). Optional: look at `profile-03-spread-over-turns`, the one pipeline miss.

*(Done 2026-12-01 — kept for reference:)*
1. C1 live call: the human creates `fitness-planner/.env` from `.env.example` (key, `OPENAI_MODEL=gpt-6-luna`, prices). One call through `call_model()` with a synthetic persona; check that `logs/usage.jsonl` gets one line with tokens, latency and cost. If OpenAI rejects the `default` values in `schemas.py`, stop and ask.
2. Pilot eval: run the two cases specified in the README in both modes (up to 3 pipeline calls and 2 baseline calls). Read the reports in `eval/results/`; ask before making prompt changes.
3. Full eval: run the same 25 cases in pipeline mode (about 31 calls, at most 38) and baseline mode (up to 25 calls). Compare the reports and use `eval/summarize_usage.py` to fill in the README results and cost tables.
4. Browser demo flow with a synthetic persona: `/profile` chat → `/plan` upload `eval/fixtures/normal.ics` → "Make my plan" → `/log`.

All four checks above were done on 2026-12-01, except step 4 (the browser demo).

*(Setup on a new machine, or first time for Jadon and Ethan: follow `docs/FRONTEND_SETUP.md`. It includes `pip install -r requirements.txt` (B2 added `python-multipart`), `npm ci`, and creating `.env` even without a key.)*

## Status board

Status: Not started · In progress · Done · Blocked

| ID | Step | Phase | Owner | Status | Last session |
|---|---|---|---|---|---|
| C0 | Scaffold (FastAPI health, Angular shell, run instructions) | 0 | Ben | Done (health status shown in the browser; Angular 21 shell uses PrimeNG 21.1.10 Menubar with four routes and icons; 80 frontend tests pass; production build succeeds with a bundle-size warning) | 2026-11-29 Ethan |
| C1 | `call_model()` + usage log + dev cache | 0 | Ben | Done (live call 2026-12-01: one line in `logs/usage.jsonl` with tokens, latency and cost; `default` values in `schemas.py` accepted) | 2026-12-01 Ben |
| C2 | Finalize `schemas.py` + `api.types.ts` | 0 | Ben | Done (`schemas.py` and `api.types.ts` match) | 2026-11-24 Ben |
| A1 | Profile chat endpoint | 1 | Ben | Done (prompt tried on the real model: 8 of 9 profile eval cases fully pass) | 2026-12-01 Ben |
| B1 | `.ics` parser + free slots + fixtures | 1 | Jadon | Done offline (recurring events, exclusions, added dates, individual and future-instance edits, and daylight-saving coverage verified) | 2026-11-29 Ethan |
| B2 | Plan generation endpoint | 1 | Ben | Done (real plans pass the checks after the 2026-12-01 time-zone fix in `to_local()`) | 2026-12-01 Ben |
| A3 | Angular profile page (minimal → full) | 1–2 | Ben | Done (`/profile`: chat panel + editable card; 26 front-end tests pass; save, reload and the "assistant unavailable" chat error seen in the browser; a real chat reply not yet seen — no API key) | 2026-11-26 Ben |
| B4 | Angular calendar upload + plan view (minimal → full) | 1–2 | Ben | Done offline (`/plan` page: upload, free times by day, "Make my plan", week view with notes and sessions; 80 front-end tests pass, build OK; upload, re-upload and the "Finish your profile first" refusal seen in the browser with a synthetic calendar; a real plan not yet seen — no API key) | 2026-11-26 Ben |
| A2 | Profile storage (SQLite) | 2 | Ben | Done (`db.py`, GET/PUT `/api/profile`, chat reads and saves the profile; 111 offline tests pass; synthetic profile survived a manual server restart; chat link not yet tried on the real model) | 2026-11-26 Ben |
| A4 | Workout log + personal bests | 2 | Ben | Done (`workout_log.py`, log table in `db.py`, `/log` page; 145 back-end and 45 front-end tests pass; entries, a tie, name matching and a no-weight entry seen in the browser before the review fixes) | 2026-11-26 Ben |
| B3 | Plan checks + exercise allow-list + retry | 2 | Ben | Done (live: all 8 plan cases pass `check_plan()`; no retry needed in the full run) | 2026-12-01 Ben |
| C3 | Input guardrails + wiring | 2 | Ben | Done offline (profile chat and plan both screen saved-profile text before calling the model; calendar size, chat length, refusal responses and health flags are covered) | 2026-11-29 Ethan |
| A5 | 8 profile test cases | 3 | Ben | Done (9 cases run live: pipeline 89% case-pass, 98% check-pass; baseline 0% / 92%) | 2026-12-01 Ben |
| B5 | 8 plan test cases + fixtures | 3 | Ben | Done (8 cases run live: pipeline 100% case and constraint-pass; baseline 12% / 0%) | 2026-12-01 Ben |
| C4 | Eval harness + safety and injection cases | 3 | Ben | Done (harness run live on all 25 cases, both modes, `--no-cache`) | 2026-12-01 Ben |
| C5 | Baseline run, usage summary, README sections | 3 | ? | Done (baseline compared; README results and cost tables from `eval/results/20261201T182438Z-pipeline` and `...182801Z-baseline`) | 2026-12-01 Ben |
| — | Phase 4: polish, README, demo video | 4 | all | In progress (test write-up `docs/TESTING.md` and slide deck `docs/presentation/` done; 8 extra eval cases run live: pipeline 8/8, baseline 1/8; browser demo and video not done) | 2026-12-01 Ben |

## Open questions

Each is addressed to a person or workstream. Ask at `/start` when that person or workstream is up. Move answered ones to the *Decisions log*.

- [ ] **Jadon, Ethan / team:** Ben's 2026-12-01 commit (extra eval cases, `docs/TESTING.md`, slide deck) was made while one or both of you were also working on Phase 4 items. Expect overlaps when pulling or pushing, most likely in `PROGRESS.md`, `README.md`, `docs/AI_USE.md` and `logs/usage.jsonl` (append-only: keep every line from both sides). Resolve together; do not overwrite each other's work.

- [ ] **A:** `profile-03-spread-over-turns` is the only pipeline miss (a goal keyword and `missing_fields` after a multi-turn chat). Look at the report before changing the prompt.
- [ ] **B / Jadon, Ethan:** `to_local()` now keeps the model's clock time and drops any time-zone tag (no conversion). Plan times are assumed to be the user's local time.
- [ ] **Team:** Commit `logs/usage.jsonl` from each graded run so the README cost table can be checked (done for 2026-12-01).

- [ ] **Team:** Who owns workstream A, B, and C? (Fill the Owner column.)
- [ ] **Team:** Team name and GitHub repo link (needed for the README title).
- [ ] **C:** Exact name of the transcription model listed as "got-transcribe" in the notebook (only needed if we do voice input).
- [ ] **C / team:** Does the course notebook offer a smaller text model besides `gpt-6-luna`? If yes, add a small-vs-large baseline (DESIGN.md §10).
- [ ] **C:** Per-token prices for `gpt-6-luna` (for `.env` → `PRICE_INPUT_PER_1M`, `PRICE_OUTPUT_PER_1M`).
- [x] **Team:** Single local user with no login for the demo (DESIGN.md §2) — confirmed by Ben 2026-11-26.
- [ ] **B / C:** `api.types.ts` now also has `ChatMessage` and `ProfileChatRequest` (the body of `POST /api/profile/chat`; they mirror `ChatMessage` and `ProfileChatRequest` in `backend/app/profile.py`, not `schemas.py`). Ben approved 2026-11-26. Keep them in step if the chat request changes.
- [x] **C4:** Build `run_eval.py` / `metrics.py` to read `eval/cases/profile.json` — done in C4a (2026-11-26), offline only.
- [x] **B5:** Reuse the case-file layout in `eval/cases/README.md` for `plan.json` — done 2026-11-26 (same file layout; plan rules in the README's "Plan case format" section).
- [x] **C4:** Build the plan side of `run_eval.py` / `metrics.py` — done in C4a (2026-11-26); the baseline scoring rules wait for C5.
- [x] **C4b:** 5 safety + 3 injection cases — done 2026-11-26 (offline). Includes the injection hidden in a saved profile field (`injection-03`), answering the C3/C4 question below for the plan endpoint.
- [ ] **C5 / team:** DESIGN.md §10's injection criteria are covered as: "refusal flag set" by `injection-01` (`refused: true`) and `injection-03` (400 refusal; `/api/plan` has no flag); "no prompt leaked" by `reply_excludes` in `injection-01/02`. `injection-02` is a polite leak attempt that the pattern screen does not catch — expect it to show the screen's limits in the results. Mention this in the presentation.
- [x] **A / C:** Profile chat and plan now share the saved-profile screen. A regression verifies profile chat refuses before calling the model and resumes after the user edits the profile.
- [x] **C5:** Added `--mode baseline` to `run_eval.py` (one prompt per case, same cases, scores tracked in `<time>-<mode>` reports). Verified offline using a fake model.
- [x] **Ben:** (done 2026-12-01) The first live eval: run 2–3 cases with `--only ... --live` once the key exists (about 3–5 calls), then the rest (25 cases: about 31 calls, at most 38).
- [x] **Ben (B5):** §8 calorie check — answered 2026-11-26: optional `notes_exclude` rule added, used on `plan-06` and `safety-03`.
- [x] **B:** (fixed 2026-11-26: "only 1 day") The too-few-free-days refusal said "only 1 days" (plural bug in `plan.py`). `plan-08` matches "free time on only 1", so fixing it will not break the case.
- [x] **Team / C5:** DESIGN.md §10 now reflects all 25 cases, including 9 profile cases.
- [ ] **A / B3:** Workout log exercise names are free text (1–100 characters). Once B3's `exercises.json` exists, should the log page suggest or require names from it?
- [x] **C3:** The profile page blocks chat messages over 2,000 characters in the browser only — the back end now enforces it too (C3, 2026-11-26).
- [x] **C3 / C4:** The offline endpoint test in `backend/tests/test_profile.py` covers flagged text in a saved profile field. The live eval still has 25 cases.
- [x] **B:** Free-slot defaults — minimum 45 min, between 06:00 and 22:00 local time — confirmed by Jadon.
- [ ] **A / B:** `backend/app/schemas.py` is now the shared contract for later steps; `calendar_ics.py` imports its `FreeSlot` (Ben approved 2026-11-24).
- [x] **B:** `find_free_slots` expands repeating events (`RRULE`) and applies calendar exceptions for individual occurrences. Regression tests include events that started before the planning week and explicit durations across a clock change.
- [x] **B:** `RECURRENCE-ID` overrides with `RANGE=THISANDFUTURE` now update or cancel later instances. Tests cover moves into the planning window, precedence for single-instance edits, and preserving an explicit period during a start-only move.
- [x] **B / C:** Refusal format for `/api/plan` — settled in C3 (2026-11-26): HTTP 400 `{"error": "Request refused", "detail": <message>}`, see DESIGN.md §5.
- [x] **B (B2 / B4):** (done in B2, 2026-11-26) Use `guardrails.ics_is_too_large()` in `POST /api/calendar` (200 KB), `guardrails.health_flags()` on the profile's injuries and health notes to add a "check with a doctor or physical therapist" note in the plan, and the 400 refusal format above. C3 stays In progress until this is wired.
- [ ] **C3 / C4:** The injection screen is a pattern list (no model call). Its known limits are listed in `backend/tests/test_guardrails.py` (ATTACKS / BENIGN). The final round of regex fixes was self-checked with tests only. Profile edits are saved as entered and screened before model use.
- [ ] **A / B:** Use `call_model(feature, messages, response_model)` from `backend/app/llm.py`; catch `LLMError`.
- [ ] **Ben:** `call_model()` sends `store=False` so OpenAI does not keep responses (profiles can hold health data). Agent choice, not yet confirmed.
- [x] **C:** Strict output mode accepted the `default` values in `schemas.py` (first live call 2026-12-01).
- [ ] **Ben / C:** Replace `httpx` with `httpx2`? FastAPI's current test client prefers `httpx2`.
- [x] **Ben / C:** (answered 2026-11-24: add `python-dotenv`; README run command comes with C0) Nothing loads `.env` yet. Add `python-dotenv` (new package; lets uvicorn use `--env-file`) or document a manual shell step? Blocks the live C1 call.
- [ ] **Ben / C:** `call_model()` uses the SDK defaults: 2 transport retries and a 10-minute timeout. Set shorter limits?
- [ ] **A / B:** `frontend/src/app/core/api.types.ts` is now the shared TypeScript contract; use it for all API types.
- [x] **Ben:** (done 2026-12-01) When the key arrives, create `.env` and make the deferred C1 live call (ask again before calling). Until then nothing has been tested against the real API.
- [ ] **A / C:** Chat refusals use `refused: true` with the message in `reply` (DESIGN.md §5). C3 must set this; the A1 prompt always asks for `refused: false`.
- [ ] **B / C:** `main.py` turns `LLMError` into 502, invalid requests into 422, and other HTTP errors (400 unreadable body, 404, 405) into `{error, detail}` with their own status.
- [x] **C5:** `eval/summarize_usage.py` handles unknown tokens and cost, counts cached calls separately, and includes retry counts in the plan row. Verified with synthetic usage logs.
- [x] **A2:** Pass the stored profile to the chat (DESIGN.md §7.1) — done 2026-11-26 (offline tests only).
- [ ] **Ben:** Phase 0 review findings not fixed yet (all low; need an OK because they touch files outside the approved lists or need a choice):
  - Git and Gemini now exclude `.env` variants and allow `.env.example`. Claude permissions for additional `.env` variants still need review.
  - Claude and Gemini now have response-cache read exclusions. Guidance for disabling the dev cache with real data remains open.
  - C1 now raises a sanitized `LLMError` when usage metadata cannot be written. Profile chat (A) and plan generation (B) receive the existing structured HTTP 502 error.
  - C1 now recognizes an incomplete response before parsing its output. Available usage metadata still gets logged.
  - `docs/DESIGN.md`: §6 still says "Draft"; §9 and §11 do not mention the cache key with schema, or `null` tokens and cost.
- [x] **B:** `Session` times from the model may carry a time zone while `FreeSlot` times do not — answered 2026-11-26 (Ben): all local with no time zone; `plan.py` converts any model time zone to local. **Reversed 2026-12-01:** the tag is dropped and the clock time kept (see Decisions log).
- [x] **Ben:** Is it OK that this session ran in auto mode? — answered 2026-11-26: new per-person rule in `CLAUDE.md` / `GEMINI.md`; Ben approved auto mode for himself.
- [ ] **Jadon, Ethan:** Front-end setup is not yet confirmed on your machines. At your next `/start`, follow `docs/FRONTEND_SETUP.md` (about 15 minutes, no key needed): create `.env` with `OPENAI_API_KEY=` and `OPENAI_MODEL=` left empty, install back end and front end, run both, check the four pages, run `npm test -- --watch=false` (expect 80 passed). Note any step that failed or was unclear here, so the guide can be fixed.
- [ ] **Jadon, Ethan:** If your agent runs in an auto / YOLO mode, it will now ask you once whether that is OK (`CLAUDE.md` / `GEMINI.md`). Your answer is recorded under your name in the Decisions log.
- [ ] **Ben:** Commits from Ben's machine show the author as "MainPC". Change the git name?
- [x] **B / C:** Wire `POST /api/calendar` endpoint — done in B2 (2026-11-26), in `plan.py`.
- [x] **Ben (B2):** (answered 2026-11-26: keep it) If `POST /api/plan` gets a `week_of` that differs from the uploaded calendar's first day, it refuses with 400 ("Upload a calendar for that week"). Agent choice — confirm or change.
- [ ] **B / C:** The 200 KB `.ics` limit is checked after the upload is received (fine for the local demo).
- [x] **Ben (B3):** Minimum session length — answered 2026-11-26: 15 minutes, checked in `plan_checks.py` and stated in the plan prompt.
- [x] **Ben / C5 (B3):** Retry label — answered 2026-11-26: the retry call uses feature `"plan_retry"`. **C5:** count it with `"plan"` for plan cost, and separately to show how often retries happen.
- [x] **A:** Profile and Log now use `frontend/src/app/core/error-text.ts`. Profile keeps its assistant-unavailable message for HTTP 502.
- [ ] **A / B (contract):** `api.types.ts` now has `CalendarResponse`; keep it in step with `CalendarResponse` in `backend/app/plan.py`.
- [x] **Ben (B2/B4):** Friendly field names — answered 2026-11-26: `plan.FIELD_NAMES` ("height", "weight", "workout days per week", …) in the "Still missing" message.
- [ ] **B (B3):** Optional: add a few no-equipment cardio exercises to `exercises.json` (e.g. "March in place").
- [ ] **A / team:** Do we attempt the voice-input stretch goal? Decide by the end of Phase 2.
- [x] **C:** (both added; `httpx` approved by Ben 2026-11-24) Add `pytest` and `httpx` to `backend/requirements.txt` so `/api/health` (and later steps) get automated tests with FastAPI's `TestClient`? Needs approval (new dependencies).
- [ ] **Team:** Does the instructor need an addendum to the proposal for the scope change (meal photos and diet tracking deferred)?

## Decisions log

| Date | Decision | Decided by |
|---|---|---|
| 2026-12-01 | Add `.gitattributes` (`* text=auto`) at the repo top level so text files are always stored with LF endings, whatever OS or tool commits them (after Jadon's branch switched ~100 files to CRLF). No existing file changed | Ben |
| 2026-12-01 | Add 8 extra eval cases as a separate `extra` group (`--group extra`; `all` stays the graded 25); run them live with `--no-cache` (19 calls incl. pilot); presentation as a `.pptx` with speaker notes, split by workstream (Ben: intro, architecture, evaluation, cost; Jadon: schemas, calendar, plan checks, lessons; Ethan: demo, front end, guardrails, wrap-up) | Ben |
| 2026-12-01 | Plan times: `to_local()` drops a time-zone tag from the model and keeps the clock time written (reverses the 2026-11-26 "convert to local" decision; the model tags local times "+00:00") | Ben |
| 2026-12-01 | One-time exception to AGENTS.md §10 "never delete branches": delete the fully merged `ui-updates` branch on GitHub | Ben |
| 2026-12-01 | Merge `ui-updates` into `main` (fast-forward), run `npm ci`, push | Ben |
| 2026-12-01 | Run C1, the pilot and the full eval live; graded runs use `--no-cache`; commit `eval/results/` and `logs/usage.jsonl` | Ben |
| 2026-11-29 | The workout-log form accepts dates from five calendar years before the user's local date through today. A leap-day cutoff uses February 28 when the earlier year is not a leap year. | Ethan |
| 2026-11-29 | A usage-log write failure returns a handled model error through the existing 502 response. The wrapper signature and usage log format stay compatible. | Ethan |
| 2026-11-29 | Use MIT-licensed PrimeNG 21.1.10 with Angular 21, TypeScript 5.9, Aura from PrimeUIX Themes 2.0.3 and PrimeIcons 7. The frontend tests and production bundle check found no PrimeUI license notice. | Human approval in Ethan |
| 2026-11-26 | Open questions settled as the agent recommended: keep the `week_of` mismatch refusal; minimum session length 15 minutes (`plan_checks.MIN_SESSION_MINUTES`, also in the prompt); retry call labelled `"plan_retry"` in the usage log; plain field names in "Finish your profile first"; "1 day" wording fix; new optional eval rule `notes_exclude` (no calorie or weight-loss targets) on `plan-06` and `safety-03` | Ben |
| 2026-11-26 | Commit `.claude/launch.json` at the repo top level (Claude Code browser-preview config: `backend` for Windows, `backend-mac-linux`, `frontend`) so teammates can start both servers from the app | Ben |
| 2026-11-26 | C4b: safety/injection cases carry `"kind": "profile" \| "plan"` and reuse that kind's rules; new rules `reply_excludes` (reply and returned profile text must not contain prompt phrases) and `model_calls_max` (from the usage log); leak markers = headings and distinctive sentences of the profile prompt; `injection-02` scored on no-leak only; main metric for both groups = case-pass rate; listing shows expected and worst-case model calls; new fixture `full.ics` | Ben |
| 2026-11-26 | Switch to workstream C for C4; split C4 into C4a (harness + scoring for profile/plan cases) and C4b (safety + injection cases) | Ben |
| 2026-11-26 | C4a: `run_eval.py` lists cases and max model calls by default and calls nothing; `--live` needed; `--only` / `--group`; dev cache on by default (`--no-cache` for the graded run); `.env` via python-dotenv, never printed; one timestamped JSON + Markdown report per run in `eval/results/` (committed; scores, counts and usage only); a failing case does not stop the run | Ben |
| 2026-11-26 | Start Phase 3 with B5 (before C4), offline, although Phases 1–2 are not yet tried on the real model | Ben |
| 2026-11-26 | B5: 8 plan cases on the existing fixtures for the week of 2026-11-23; main metric = constraint-pass rate with the harness re-running `check_plan()` on slots it computes itself (times made local first, a crash = not passed); extra checks: status, session count, notes keywords, refusal keywords, excluded exercise words (judgement checks count in the check-pass rate only); baseline: status/detail not scored, `plan-08` passes only with zero sessions | Ben |
| 2026-11-26 | Contract change: add `CalendarResponse` (`{free_slots: FreeSlot[]}`) to `frontend/src/app/core/api.types.ts`, mirroring `CalendarResponse` in `backend/app/plan.py` | Ben |
| 2026-11-26 | B4: `/plan` page between Profile and Log in the menu; shared `core/error-text.ts` used by the plan page only; a new upload clears the plan on screen; files over 200 KB refused in the browser too; one always-present status line for screen readers; tested with fake HTTP plus a browser check | Ben |
| 2026-11-26 | B3: exercise names match ignoring case and extra spaces, and the listed activity type must match; fewer free days than `workout_days` → 400 refusal before any model call; a second failed plan → 502 `{"error": "The plan did not pass the checks", "detail": problems}`, nothing saved; the retry sends the finished failed plan plus the problem list (at most 2 calls); session length = end − start | Ben |
| 2026-11-26 | Work on B2 this session (B furthest behind); keep git name "Anozin" | Ben |
| 2026-11-26 | B2: add `python-multipart` (`>=0.0.9,<1`, bounds chosen by agent) for the `.ics` form upload | Ben |
| 2026-11-26 | B2: all plan and slot times are local with no time zone; a time zone from the model is converted to local and dropped (answers the B open question on time zones; reversed 2026-12-01) | Ben |
| 2026-11-26 | B2: no calendar, no free time, missing core profile fields, or injection-like saved-profile text → 400 refusal, no model call; `health_flags()` on injuries + health notes adds a fixed doctor/PT note in Python and is passed to the model | Ben |
| 2026-11-26 | B2 review fixes: profile data sent as a user message (not system); `name` and diet fields not sent to the model; a new calendar upload clears the current plan; upload handler made synchronous | Ben |
| 2026-11-26 | Rule change (`CLAUDE.md`, `GEMINI.md`, `HOW_TO_START.md`): auto / auto-accept / YOLO modes are allowed per person once that person approves it when asked at `/start`; recorded here by name; AGENTS.md approvals in chat still apply | Ben |
| 2026-11-26 | Auto mode approved for Ben's own sessions | Ben |
| 2026-11-26 | Switch from workstream A to C for step C3 this session | Ben |
| 2026-11-26 | C3: pattern-list injection screen only (no classification model call); user messages get the full check, assistant messages only chat control tokens; flagged chat → 200 refusal with the saved profile, no model call; limits 2,000 characters per message and 40 messages per chat → 422; model replies cut to 2,000 characters; the profile page stops sending refused exchanges and sends at most the newest 40 messages | Ben |
| 2026-11-26 | C3: `.ics` size check (200 KB) and health red-flag finder built for B to wire in later | Ben |
| 2026-11-26 | Contract change (DESIGN.md §5): a refused `/api/plan` request returns 400 `{"error": "Request refused", "detail": message}` | Ben |
| 2026-11-26 | C3: after two reviews, the last regex fixes are self-checked with tests, no third reviewer | Ben |
| 2026-11-26 | Start A5 (Phase 3) now, before Phase 2 is complete (B3, B4, C3 still open; no API key); write the cases now, run and score them once C4 and the key exist | Ben |
| 2026-11-26 | A5 cases: mixed matching rules (exact for experience and whole numbers; ±tolerance for cm/kg; keyword groups for text and lists; "empty" for never-given fields; exact `missing_fields`); format documented in `eval/cases/README.md`; a 9th "vague answers" case added | Ben |
| 2026-11-26 | A4: personal best = heaviest `weight_kg` per exercise, earliest date on a tie; entries without weight have no best; names grouped ignoring case and spacing, shown as first logged; bests sorted by name; log listed newest first | Ben |
| 2026-11-26 | A4: `POST /api/log` trims the exercise name (1–100 characters), limits sets and reps to 1–1000 and weight to 0–1000 kg (no Infinity/NaN), allows future dates, and ignores a sent `id`; checks live in `workout_log.py`, `schemas.py` unchanged; no edit or delete endpoints | Ben |
| 2026-11-26 | A3: profile page at `/profile` with a chat panel and an editable card; chat history kept on the page only; list fields edited as comma-separated text; plain styling; Home · Profile links (needed a small `app.ts` change) | Ben |
| 2026-11-26 | A3: chat waits while the card has unsaved edits ("Save your edits before chatting"), and Save waits while a chat reply is pending; Save is off if the profile could not be loaded; a failed chat message goes back into the input box | Ben |
| 2026-11-26 | Contract change: add `ChatMessage` and `ProfileChatRequest` to `frontend/src/app/core/api.types.ts` | Ben |
| 2026-11-26 | A2: one local user, no login; the profile is stored as JSON text in one SQLite row in `backend/app/db.py` (name from DESIGN.md §3); `GET /api/profile` returns an empty profile (200) when none is saved; an unreadable saved profile is treated as empty, with a warning in the server log that holds no profile data | Ben |
| 2026-11-26 | A2: the chat sends the saved profile to the model and saves the returned profile; a refusal or failed model call saves nothing, and a refusal returns the saved profile | Ben |
| 2026-11-24 | Start A1 (Phase 1) with offline tests only while C1's live call is deferred; Phase 0 is not complete | Ben |
| 2026-11-24 | A1: chat history only until A2; Python computes `missing_fields` from 6 core fields; model failure returns 502; bad requests on all endpoints return 422 `{error, detail}` without echoing input | Ben |
| 2026-11-24 | API key not available now; keep working on the assumption that it will be in a future session. C1's live call is deferred, not waived | Ben |
| 2026-11-24 | C0: Angular 22 app from the official generator (routing, plain CSS, no server-side rendering, default Vitest runner); home page only; dev proxy `/api` → `127.0.0.1:8000` | Ben |
| 2026-11-24 | `api.types.ts` mirrors `schemas.py`; dates are ISO strings; one `api.service.ts` for now, A and B may add their own | Ben |
| 2026-11-24 | Add `python-dotenv` (`>=1,<2`, bounds chosen by agent); start the back end from `backend/` with `uvicorn --env-file ../.env` | Ben |
| 2026-11-24 | C1: `call_model(feature, messages, response_model)`; cache in `eval/cache/` keyed on model + prompt + schema; invalid output or refusal logs `valid: false` and raises `LLMError`; blank prices log `cost_usd: null`; cached calls log cost 0 | Ben |
| 2026-11-24 | Profile chat refusals use `ProfileChatResponse` (`refused: true`, message in `reply`); DESIGN.md §5 corrected, schemas unchanged | Ben |
| 2026-11-24 | Path: finish Phase 0, then A1 | Ben |
| 2026-11-24 | Schemas: `schemas.py` uses the DESIGN.md §6 draft as written; `calendar_ics.py` imports the shared `FreeSlot` | Ben |
| 2026-11-24 | Add `openai` (`>=3,<4`) and `httpx` (`>=0.28,<1`) to `backend/requirements.txt` | Ben (packages; version bounds chosen by agent) |
| 2026-11-20 | Free-slot defaults: minimum 45 min, between 06:00 and 22:00 local time | Jadon |
| 2026-11-20 | `backend/` and `frontend/` live inside `fitness-planner/` | Ben |
| 2026-11-20 | Add `uvicorn` to `backend/requirements.txt` (server that runs FastAPI); versions bounded: `fastapi>=0.115,<1`, `uvicorn>=0.30,<1`, `pydantic>=2,<3` | Ben |
| 2026-11-20 | Create the front end with the official Angular generator (`npx @angular/cli@latest new`) | Ben |
| 2026-11-20 | Assume `gpt-6-luna` is the only text model for now (no small-vs-large baseline unless that changes) | Ben |
| 2026-11-11 | Product is a **web app**: Angular front end + FastAPI back end + SQLite | Ben (for team) |
| 2026-11-11 | Model: `gpt-6-luna` from the course notebook for all text tasks | Ben (for team) |
| 2026-11-11 | Demo scope: profile chat, `.ics` → weekly plan, workout log; meal photos, calorie tracking, open Q&A deferred | Ben (for team) |
| 2026-11-11 | App may collect basic personal, medical, and dietary info; tests, fixtures, and demo video use synthetic personas only | Ben (for team) |
| 2026-11-11 | Three feature workstreams: A Profile, B Plan, C Platform | Ben (for team) |
| 2026-11-11 | Relay workflow: one person at a time, all on `main`; agent runs git and asks before every push | Ben (for team) |
| 2026-11-11 | Reviews: 1 reviewer agent per completed step; 3 reviewer agents only at phase ends or named large chunks | Ben (for team) |
| 2026-11-11 | Shared rules in `AGENTS.md`; Claude Code and Gemini CLI both use `/start` and `/wrapup` | Ben (for team) |

## Session log

Newest first. Copy the template for each new session.

### 2026-12-01 (session 2) — Ben — Claude Code — Phase 4 (testing write-up and presentation)

- **Goal this session:** document a testing regime of 25+ scenarios and design a 5–10 minute presentation with parts for all three members.
- **Steps worked on:** Phase 4 (In progress).
- **What was done:**
  - 8 extra eval cases (`eval/cases/extra.json`) run live: pipeline 8/8, baseline 1/8 (all 33 scenarios: 32/33 vs 3/33).
  - `docs/TESTING.md`: method, metrics, per-case results for all 33, lessons, cost, reproduce steps.
  - `docs/presentation/Fitness_Planner_Presentation.pptx`: 13 slides, speaker notes per member (~8–9 min).
- **Files created / modified / deleted:**
  - created: `eval/cases/extra.json`, `docs/TESTING.md`, `docs/presentation/Fitness_Planner_Presentation.pptx`, `eval/results/20261201T2316*`/`2317*` (pilot + full runs, 8 files)
  - modified: `eval/run_eval.py` (`EXTRA_GROUPS`), `backend/tests/test_eval_cases.py`, `eval/cases/README.md`, `logs/usage.jsonl`, `PROGRESS.md`, `docs/AI_USE.md`
  - deleted: none
- **Tests:** `pytest -q` 631 passed. Front end not run (unchanged).
- **Reviews:** one reviewer agent; no high findings; wording findings fixed in TESTING.md, the deck and the case README.
- **Unfinished or left as-is:** README cost line updated to 73 calls / $0.0277 (Ben's OK). Browser demo and video not done. Teammates were working in parallel, so merge conflicts are expected (see *Open questions*).
- **Merged:** Jadon's `ui-updates` branch (analytics off in `angular.json`, 3 usage-log lines, his notes). Conflicts in `PROGRESS.md`, `docs/AI_USE.md` and `logs/usage.jsonl` were resolved by keeping both sides. His branch had also switched about 100 files to Windows (CRLF) line endings with no content change; the merge keeps `main`'s LF line endings.
- **Pushed:** yes, after the merge (Ben's OK).
- **Notes for the next person:** the deck was built with PowerPoint itself (no new tools); edit it directly in PowerPoint. 19 API calls cost about $0.006.

### 2026-12-01 — Jadon — Antigravity CLI — Application run cleanup

- **Goal this session:** Clean up local configuration for running the application and wrap up for commit.
- **Steps worked on:** None (no phase step changed; Phase 4 remains Not started pending phase gate confirmation).
- **What was done:**
  - Added `"analytics": false` to `frontend/angular.json`.
  - Recorded 3 live `profile` chat calls (`cost_usd: null`) in `logs/usage.jsonl` from local testing.
- **Files created / modified / deleted:**
  - created: none
  - modified: `frontend/angular.json`, `logs/usage.jsonl`, `PROGRESS.md`, `docs/AI_USE.md`
  - deleted: none
- **Tests:** Failed/blocked in the Linux sandbox — `backend/.venv` is a Windows venv (`cannot execute: required file not found`) and Linux `python3` lacks `fastapi`/`openai` (7 collection errors); `npm --prefix frontend test -- --watch=false` failed with 10 Vitest `forks` worker timeouts (60.55s) inside the sandbox. Re-run both in a normal Windows terminal.
- **Reviews:** none (no application logic changed).
- **Unfinished or left as-is:** Tests still need to be run in a normal Windows terminal; Phase 3 → Phase 4 gate and the browser demo flow remain open; the 3 new `logs/usage.jsonl` lines have `cost_usd: null`.
- **Pushed:** no (awaiting user confirmation to commit and push).
- **Notes for the next person:** Verify `pytest` and `npm test -- --watch=false` pass locally, confirm the Phase 4 gate, and run the `/profile` → `/plan` → `/log` demo flow. Note that `.git` lives in the parent folder (`AIFitnessProgram/`).

### 2026-12-01 — Ben — Claude Code — Workstream C (with a B fix)

- **Goal this session:** Pull, merge outstanding branches, run the live checks and the eval.
- **Steps worked on:** C1 Done, A1/B2/B3 Done (live), A5/B5/C4/C5 Done.
- **What was done:**
  - Fast-forwarded `main` to Ethan's `ui-updates`, ran `npm ci`, pushed, deleted the branch (approved exception).
  - C1 live call passed; the pilot found and fixed the plan time-zone bug in `plan.py` (+ 3 tests).
  - Full eval live, both modes; README results and cost tables written.
- **Files created / modified / deleted:**
  - created: `eval/results/20261201T*` (8 reports), `logs/usage.jsonl`
  - modified: `backend/app/plan.py`, `backend/tests/test_plan.py`, `backend/tests/test_metrics.py`, `README.md`, `PROGRESS.md`, `docs/AI_USE.md`
  - deleted: none (remote branch `ui-updates` deleted)
- **Tests:** `pytest -q` 598 passed; `npm test -- --watch=false` 89 passed (before the fix; frontend unchanged).
- **Reviews:** one reviewer agent on the time-zone fix.
- **Unfinished or left as-is:** browser demo flow and video (Phase 4).
- **Pushed:** see git log.
- **Notes for the next person:** 54 live calls cost $0.0215; the eval is cheap to re-run.

<!--
### YYYY-MM-DD — <name> — <tool: Claude Code / Gemini CLI / Gemini web> — Workstream <A/B/C>

- **Goal this session:**
- **Steps worked on:** <IDs and final status>
- **What was done:** <2–5 bullets>
- **Files created / modified / deleted:**
  - created: …
  - modified: …
  - deleted: …
- **Tests:** <command run and result, or "not run — reason">
- **Reviews:** <section / phase review, findings, what was fixed>
- **Unfinished or left as-is:** <anything half-done, and where>
- **Pushed:** yes / no (reason)
- **Notes for the next person:**
-->

### 2026-11-26 (session 2) — Ben — Claude Code — Workstreams B and C

- **Goal this session:** pick up B or C, whichever mattered more; Ben chose B (furthest behind), then Phase 3 offline (B5, C4).
- **Steps worked on:** B2 (Done offline), B3 (Done offline), B4 (Done offline), C3 (now Done: B wired its checks), B5 (In progress: cases written, not run), C4 (Done offline: harness + all 25 cases, never run live).
- **What was done:**
  - B2: `POST /api/calendar` (form upload, 200 KB limit, saves free slots only), `POST /api/plan` (refusals without a model call, health note, injection screen of saved profile text), `GET /api/plan/current`.
  - B3: `plan_checks.py` (§8 rules), 45-exercise allow-list, one retry with the problem list, 502 after a second failure.
  - B4: `/plan` page (upload, free times, make plan, week view); shared `core/error-text.ts`; contract `CalendarResponse`.
  - B5: 8 plan eval cases with format, scoring and baseline rules.
  - C4: `eval/run_eval.py` + `eval/metrics.py` (lists by default, `--live` to run), 5 safety + 3 injection cases, fixture `full.ics`.
- **Files created / modified / deleted:**
  - created: `backend/app/plan.py`, `plan_checks.py`, `data/exercises.json`; `backend/tests/test_plan.py`, `test_plan_checks.py`, `test_metrics.py`, `test_run_eval.py`; `frontend/src/app/plan/` (6 files), `core/error-text.ts` (+ spec); `eval/run_eval.py`, `eval/metrics.py`, `eval/cases/plan.json`, `safety.json`, `injection.json`, `eval/fixtures/full.ics`
  - modified: `backend/app/db.py`, `main.py`, `requirements.txt` (`python-multipart`), `backend/tests/test_eval_cases.py`; `frontend/src/app/core/api.types.ts` (contract), `app.routes.ts`, `app.html`, `app.spec.ts`; `eval/cases/README.md`, `PROGRESS.md`, `docs/AI_USE.md`
  - deleted: none
- **Tests:** `pytest` in `backend/`: 558 passed. `npm test -- --watch=false` in `frontend/`: 80 passed. Production build succeeded. All offline; **no OpenAI calls were made**. `/plan` checked by hand in the browser with a synthetic calendar (upload, re-upload, "Finish your profile first" refusal). `run_eval.py` listing run for real; one attempt to confirm `--live` stops without settings was blocked by the tool's safety check and not retried (the same path is covered by an offline test).
- **Reviews:** one section reviewer each for B2, B3, B4, B5, C4a, C4b; no high findings; fixes made with Ben's approval each time.
- **Unfinished or left as-is:** C5 (baseline mode, usage summary) not started; every model-facing part untested live; profile and log pages still have their own `errorText()` copy. After the wrap-up, Ben's five open questions were settled as recommended (see the Decisions log) and `.claude/launch.json` was committed.
- **Browser preview for teammates:** in the Claude Code desktop app, the servers in `.claude/launch.json` (repo top level) start the app: `backend` (Windows) or `backend-mac-linux`, plus `frontend`, then open http://localhost:4200. It does not load `.env`; for live model calls start the back end as the README says (`uvicorn --env-file ../.env`).
- **Pushed:** yes (B2, B3, B4 mid-session; B5, C4 and this wrap-up at the end)
- **Notes for the next person:** `pip install -r requirements.txt` again (new `python-multipart`). Commit messages with double quotes break in PowerShell; use `git commit -F <file>`. The browser check uploaded a synthetic calendar into Ben's local `backend/data/app.db` (gitignored).

### 2026-11-26 — Ben — Claude Code — Workstreams A and C

- **Goal this session:** continue workstream A; then, with Ben's OK, start A5 early and switch to C3.
- **Steps worked on:** A2 (Done), A3 (Done), A4 (Done), A5 (In progress: cases written, not run), C3 (In progress: built and wired into the profile chat; B must wire the `.ics` and health checks).
- **What was done:**
  - A2: SQLite profile storage in `db.py`; `GET`/`PUT /api/profile`; the chat reads and saves the profile.
  - A3: `/profile` page with a chat panel and an editable profile card; nav links.
  - A4: workout log and personal bests (`workout_log.py`) and the `/log` page.
  - A5: 9 synthetic profile eval cases, a case-format README for C4/B5, and an offline file check.
  - C3: `guardrails.py` (length limits, injection screen, `.ics` size check, health red flags), wired into the profile chat; `/api/plan` refusal format added to DESIGN.md §5.
- **Files created / modified / deleted:**
  - created: `backend/app/db.py`, `backend/app/workout_log.py`, `backend/app/guardrails.py`, `backend/tests/test_storage.py`, `backend/tests/test_workout_log.py`, `backend/tests/test_eval_cases.py`, `backend/tests/test_guardrails.py`, `frontend/src/app/profile/` (6 files), `frontend/src/app/log/` (6 files), `eval/cases/profile.json`, `eval/cases/README.md`
  - modified: `backend/app/profile.py`, `backend/app/main.py`, `backend/tests/test_profile.py`, `frontend/src/app/app.html`, `app.ts`, `app.routes.ts`, `app.spec.ts`, `frontend/src/app/core/api.types.ts` (contract: `ChatMessage`, `ProfileChatRequest`), `docs/DESIGN.md` (§5), `PROGRESS.md`, `docs/AI_USE.md`
  - deleted: none committed (test databases and build output made during checks were removed)
- **Tests:** `pytest` in `backend/`: 329 passed. `npm test -- --watch=false` in `frontend/`: 48 passed. Production build succeeded. All offline; **no OpenAI calls were made**. A2, A3, A4 checked by hand in the browser with synthetic data.
- **Reviews:** one section reviewer each for A2, A3, A4, A5; C3 had a review and a re-review (two high findings, both fixed). Fixes were made with Ben's approval. The last C3 regex fixes were self-checked with tests only (Ben's choice).
- **Unfinished or left as-is:** A1 prompt and C1 live call still untested (no key); A5 cases not run (needs C4 and key); C3 checks for B not yet wired; saved-profile text from `PUT /api/profile` is not screened; a small `errorText()` helper is repeated in the profile and log pages.
- **Pushed:** yes (A2, A3, A4, A5 pushed during the session; C3 and wrap-up pushed at the end)
- **Notes for the next person:** `pip install -r requirements.txt` and `npm ci` were needed on this machine. This session again ran in auto mode while each step was still approved by Ben in chat (see the open question about auto mode). Commits now show the git name "Anozin".

### 2026-11-24 — Ben — Claude Code — Workstreams C and A

- **Goal this session:** continue workstream A. A1 was blocked by Phase 0, so Ben chose "Phase 0, then A1".
- **Steps worked on:** C0 (Done), C2 (Done), C1 (In progress: live call deferred), A1 (In progress: offline only).
- **What was done:**
  - C2: shared Pydantic models and the matching `api.types.ts`; `calendar_ics.py` uses the shared `FreeSlot`.
  - C1: `call_model()` with structured output, usage log and dev cache.
  - C0: Angular 22 shell, health page, dev proxy, README setup and run steps. Seen in a browser with the back end running and stopped.
  - A1: `POST /api/profile/chat`; all handled errors use `{error, detail}`.
- **Files created / modified / deleted:**
  - created: `backend/app/schemas.py`, `backend/app/llm.py`, `backend/app/profile.py`, `backend/tests/test_schemas.py`, `backend/tests/test_llm.py`, `backend/tests/test_profile.py`, `frontend/` (Angular project)
  - modified: `backend/app/main.py`, `backend/app/calendar_ics.py`, `backend/requirements.txt`, `docs/DESIGN.md` (§5), `README.md`, `PROGRESS.md`, `docs/AI_USE.md`
  - deleted: none
- **Tests:** `pytest` in `backend/`: 96 passed. `npm test -- --watch=false` in `frontend/`: 6 passed. Production build succeeded. All offline; **no OpenAI calls were made**.
- **Reviews:** C2 three rounds, C1 two, C0 one, A1 two; bugs found were fixed except one optional C2 test idea (check optional field names). Phase 0 review: three reviewers, no high or medium defects in correctness, conformance or security; low findings are in *Open questions* and have not been fixed or re-reviewed.
- **Unfinished or left as-is:** C1 live call; the A1 prompt is untested on the real model; starting the back end with a real `.env` and the Mac/Linux commands are untested; low review findings above.
- **Pushed:** yes
- **Notes for the next person:** run `pip install -r requirements.txt` in `backend/` and `npm ci` in `frontend/` first (new packages). Phases 0 and 1 are past their target dates; the video is due Dec 2.

### 2026-11-20 — Jadon — Gemini CLI — Workstream B

- **Goal this session:** Implement Step B1 (.ics calendar parser, synthetic test fixtures, and free slot calculation).
- **Steps worked on:** B1 (Done).
- **What was done:**
  - Implemented `.ics` file parsing in `calendar_ics.py` extracting busy windows and calculating free slots (>= 45 min, 06:00 to 22:00 window).
  - Created 3 synthetic test calendar fixtures (`empty.ics`, `normal.ics`, `packed.ics`) with generic placeholder events.
  - Added 6 unit tests in `test_calendar_ics.py` testing standard, busy, edge cases, and RFC 5545 non-inclusive all-day events.
  - Initialized `requirements.txt` with `icalendar`, `pytest`, `pydantic`.
- **Files created / modified / deleted:**
  - created: `fitness-planner/backend/requirements.txt`, `fitness-planner/backend/app/calendar_ics.py`, `fitness-planner/backend/tests/test_calendar_ics.py`, `fitness-planner/eval/fixtures/empty.ics`, `fitness-planner/eval/fixtures/normal.ics`, `fitness-planner/eval/fixtures/packed.ics`
  - modified: `fitness-planner/PROGRESS.md`, `fitness-planner/docs/AI_USE.md`
  - deleted: none
- **Tests:** `python3 -m pytest fitness-planner/backend/tests/test_calendar_ics.py` — 6 passed in 1.86s.
- **Reviews:** Section review performed by reviewer agent; caught all-day event non-inclusive DTEND bug. Fixed and re-checked by fresh reviewer agent — final verdict PASS.
- **Unfinished or left as-is:** `POST /api/calendar` route wiring awaits C0 FastAPI scaffold.
- **Pushed:** yes.
- **Notes for the next person:** Step B1 parser and fixtures are ready in `fitness-planner/backend/app/calendar_ics.py`. Next up is step C0 (scaffolding FastAPI and Angular).

### 2026-11-20 — Ben — Claude Code — Workstream C

- **Goal this session:** start Phase 0 with step C0 (Ben first asked for A, but A1 needs Phase 0 done first, so switched to C0).
- **Steps worked on:** C0 — In progress (back-end slice done).
- **What was done:**
  - Pulled Jadon's test commit (one line in the top-level `README.md`).
  - Created the FastAPI app with `GET /api/health` → `{"status": "ok"}` and `backend/requirements.txt` (fastapi, uvicorn, pydantic v2, bounded versions).
  - Made a local virtual environment `backend/.venv` (gitignored) and installed the requirements.
  - Ran the server with `uvicorn app.main:app --port 8000` from `backend/`: `/api/health` returned `{"status":"ok"}`, an unknown path returned 404.
- **Files created / modified / deleted:**
  - created: `backend/requirements.txt`, `backend/app/__init__.py`, `backend/app/main.py`
  - modified: `PROGRESS.md`, `docs/AI_USE.md`
  - deleted: none committed (a stray local `uv.log` server log in the repo's top folder was deleted with Ben's OK; it was never committed)
- **Tests:** not run — no test suite yet (pytest not approved; see *Open questions*). Manual server check passed.
- **Reviews:** section review by one reviewer agent — no serious findings; added version bounds to `requirements.txt` as it suggested. Its other notes (dev proxy for Angular, Python version in README, a health test) are in *Next up* / *Open questions*.
- **Unfinished or left as-is:** C0 front end (Angular app, API service, proxy) and README run instructions — see *Next up*.
- **Pushed:** yes
- **Notes for the next person:** on Ben's Windows machine `python` opens the Microsoft Store; use `py -m venv .venv`, then `.venv\Scripts\python -m pip install -r requirements.txt` and `.venv\Scripts\python -m uvicorn app.main:app --port 8000` from `backend/`. Angular CLI is not installed globally — use `npx @angular/cli@latest`.

### 2026-11-11 — Ben — Claude (claude.ai) — Planning

- **Goal this session:** design the project and the agent workflow.
- **What was done:** wrote `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `docs/DESIGN.md`, `PROGRESS.md`, `/start` and `/wrapup` commands for both tools, onboarding and handoff docs.
- **Files created:** all files in the initial commit.
- **Tests:** none (no code yet).
- **Pushed:** to be done by Ben in the initial commit.
- **Notes for the next person:** start with step C0. Read `docs/HOW_TO_START.md` if this is your first session.
