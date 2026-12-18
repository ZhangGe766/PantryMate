# Test Plan

Acceptance standard: **defense deck slide 9 ("08 · Evaluation Plan", page 09/11)**, which matches proposal §3.9. Planned targets and actual results are kept separate: this file is the plan; results live in [TEST_RECORD.md](TEST_RECORD.md) and `docs/test-records/`.

## Track 1 · AI ingredient recognition (weeks 13–15)
- Dataset: 50–60 of the user's own kitchen photos (single/multi item, packaged and fresh, varied lighting and angles). Labels fixed before the first benchmark run.
- Matching rule (to confirm with advisor): a prediction matches a label if the normalised names are equal, or equal after singular/plural normalisation, or listed as synonyms in a fixed synonym table written before evaluation (e.g. "scallion" = "spring onion"). Each label can be matched once.
- Metrics: Precision ≥ 85 %, Recall ≥ 80 %, F1 ≥ 82 %, category accuracy ≥ 90 % (over matched pairs), Zod JSON validity 100 %, latency mean ≤ 5 s and p95 ≤ 10 s.
- Raw validity, strict-schema validity and "usable after lenient repair" are reported separately (the API logs all three per call). Failed calls stay in the denominator.

## Track 2 · AI recipes (weeks 13–15)
- 25–30 scenarios: 2–8 ingredients, 1–3 expiring items, varied allergies/diets.
- Expiring utilisation = recipes whose `usesExpiring` contains ≥ 1 of the scenario's expiring items ÷ recipes returned. Target ≥ 85 %.
- Grounding = main ingredients (fromInventory = true) that match a scenario item ÷ main ingredients. Target ≥ 85 %.
- Compliance = recipes shown to the user with 0 violations, checked by a human against the scenario constraints (not only by our rule engine). Target 100 %; any violation is recorded with the recipe. Removed recipes and "please verify" cases are counted and reported.
- JSON validity 100 %, latency mean ≤ 8 s / p95 ≤ 12 s, practicality Likert ≥ 4.0/5 (rubric: realistic with listed ingredients, steps clear, quantity sensible, uses expiring item meaningfully, 1–5 each, averaged).
- A limited test with 0 violations is not a safety guarantee; the report says so.

## Track 3 · System & integration
| Check | Tool | Target | Now |
|---|---|---|---|
| Backend coverage (statements/lines, v8) on `apps/api/src` minus bootstrap & network adapter | Vitest | ≥ 80 % | 97.5 % / 98.3 % (2026-12-18) |
| REST & auth contracts incl. 401/400 | Supertest now, Postman suite later | 100 % pass | Supertest 55/55; Postman NOT RUN |
| Notification schedule/cancel accuracy | Device test cases N1–N6 below | 100 % | NOT RUN |
| 5 core E2E flows | Maestro on Android device | 5/5 | NOT RUN |

Notification cases: N1 create item → 2 alerts scheduled · N2 edit date → old cancelled, new scheduled · N3 consume → cancelled · N4 delete → cancelled · N5 change lead days → all rescheduled · N6 past trigger → not scheduled · plus permission denied → dashboard still works.

Maestro flows (testIDs already in the app): E1 manual add → dashboard · E2 barcode scan → confirm → save · E3 photo → review → save · E4 expiring info + reminder handling · E5 generate recipe → save favourite.

## Track 4 · Usability (user runs the study)
12–15 target users, 4 unassisted tasks (log an item, find expiring items, add by photo, get and save a recipe), standard 10-item SUS, usefulness 1–5. Targets: completion ≥ 90 %, log item ≤ 45 s, recipe flow ≤ 60 s, SUS ≥ 70, usefulness ≥ 4.0. Templates and calculator come in weeks 13–14; no participant data is created by Claude.
