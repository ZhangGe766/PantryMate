# Track 2 recipe benchmark — run 3 (real Gemini): automatic metrics PASS, practicality NOT RUN

- Date: 2026-12-19, started 07:41:43 UTC (14:41 Bangkok)
- Commit: `52c66ac` (same recipe code as `447ff20`, plus the merged language branch), worktree on the developer PC
- Environment: Windows 11 Home China 10.0.26300, Node v22.16.0; `gemini-3.5-flash-lite`, timeout 15 000 ms, default thinking level; 8 s pause between scenarios
- Command: `npm run bench:recipes -- --pause-ms 8000`; pre-check `npx vitest run` → 107/107
- Raw files (in `../raw/2026-12-18/ai-benchmark/`, folder named after the first run): [result JSON](../raw/2026-12-18/ai-benchmark/bench-recipes-2026-12-19T07-41-43-530Z.json), [console](../raw/2026-12-18/ai-benchmark/bench-console-run3.txt), [rating sheet with full recipe text](../raw/2026-12-18/ai-benchmark/bench-recipes-2026-12-19T07-41-43-530Z-rating-sheet.csv) (made with `--sheet`), [plain rating sheet](../raw/2026-12-18/ai-benchmark/bench-recipes-2026-12-19T07-41-43-530Z-ratings.csv)
- Re-score: `npm run bench:recipes -- --rescore ../../docs/test-records/raw/2026-12-18/ai-benchmark/bench-recipes-2026-12-19T07-41-43-530Z.json` reproduces every number below (cloud container, Node v22.23.5, 2026-12-19).

## Result

| Metric | Value | Target | |
|---|---|---|---|
| Scenarios answered | 28 / 28 (each 3 recipes except s23: 1) | all | PASS |
| Expiring utilisation | 100 % (82/82 shown recipes use ≥ 1 urgent item); 28/28 scenarios | ≥ 85 % | PASS |
| Compliance | 100 %, 0 violations (automatic checker, full text) | 0 violations | PASS (automatic); **human check NOT RUN** |
| Grounding | 100 % of the model's "from inventory" claims match a provided ingredient | ≥ 85 % | PASS |
| JSON validity | 100 % (28/28 answers, strict Zod, first attempt) | 100 % | PASS |
| Latency mean / p95 | 2 614 / 3 166 ms (max 3 294) | ≤ 8 000 / ≤ 12 000 ms | PASS |
| Practicality (1–5) | NOT RUN | ≥ 4.0 | needs human rating of 82 recipes |

Other: 0 model-call failures (28 calls), 0 regenerations; non-staple ingredients from the pantry 91.5 %.
Guardrail removed 2 recipes, both correctly (s23 vegan + gluten: "Simple Mushroom and Onion Rice" with butter; "Creamy Mushroom Rice" with milk and cream).

## Reading the result

- Track 2 is **not complete**: the practicality rating and the human violation check are NOT RUN. Compliance "100 %" is the automatic keyword checker only (ADR-035); it can miss conflicts it has no word for.
- Utilisation at 100 % uses the fixed definition "uses at least one urgent item". It does not say every urgent item was used.
- Availability risk stays open: runs 1, 2 and 2b (below) at 2026-12-18 17:42–19:04 UTC answered only 15, 7 and 15 of 28 because of Gemini 503 and timeouts. This run answered 28/28 at a different time of day with the same code path; the difference is attributed to Gemini load, not measured.

## Extra run found on the PC (run 2b)

`bench-recipes-2026-12-18T19-04-32-987Z.json` was already in `apps/api/data` on the PC and had not been committed; it was not started by the recorded run-1/2/3 commands, so the commit used is not recorded (the console file is `bench-console-run3-2026-12-19_0304.txt`, local time 03:04). Same model, Node v22.16.0, default pause. Result (re-scored here): **FAIL** — 15/28 answered (41 calls, 26 failed: 8 scenarios ended with 503, 5 with timeout), mean 5 820 ms, p95 13 172 ms; answered subset 100 % utilisation/compliance/grounding/validity, 0 guardrail removals. Kept as evidence of the availability risk.

## Next

1. Rate the 82 recipes with the rubric in [RECIPES.md](RECIPES.md) (sheet linked above; fill `usefulness_1to5` and `violation_y_n`), then `--rescore … --ratings <sheet>` and add the result to this record.
2. The proposal places the formal benchmark in W13–14; re-run on the final code then.
