# Track 2 recipe benchmark — run 1 (real Gemini): FAIL / incomplete

- Date: 2026-12-18 (started 17:42:53 UTC)
- Commit: `201bff9` (code `67e785d`), detached worktree on the developer PC
- Environment: Windows 11 Home China 10.0.26300, Node v22.16.0; `gemini-3.5-flash-lite`, AI timeout 15 000 ms, default thinking level; 4 s pause between scenarios
- Command: `cd apps/api && npm run bench:recipes` (28 scenarios, `apps/api/bench/recipe-scenarios.json`)
- Pre-check: `npx vitest run` on the PC → 104/104
- Raw files: [result JSON](../raw/2026-12-18/ai-benchmark/bench-recipes-2026-12-18T17-42-53-891Z.json) (scenarios, every raw model answer, recipes as shown, AI log), [console](../raw/2026-12-18/ai-benchmark/bench-console.txt), [rating sheet (empty)](../raw/2026-12-18/ai-benchmark/bench-recipes-2026-12-18T17-42-53-891Z-ratings.csv)
- Re-score: `npm run bench:recipes -- --rescore ../../docs/test-records/raw/2026-12-18/ai-benchmark/bench-recipes-2026-12-18T17-42-53-891Z.json` reproduces the numbers below (checked in the cloud container, Node v22.23.5).

## Result

| Metric | Value | Target | |
|---|---|---|---|
| Scenarios answered | 15 / 28 | all | **FAIL** |
| Expiring utilisation | 100 % (39/39 shown recipes) | ≥ 85 % | pass on answered subset |
| Compliance | 100 %, 0 violations (automatic only) | 0 violations | pass on answered subset; human review NOT RUN |
| Grounding | 100 % | ≥ 85 % | pass on answered subset |
| JSON validity | 100 % (16/16 answers received) | 100 % | pass; 28 calls returned no answer |
| Latency mean | 5 666 ms | ≤ 8 000 ms | pass |
| Latency p95 | 17 843 ms | ≤ 12 000 ms | **FAIL** (s21, see below) |
| Practicality | NOT RUN | ≥ 4.0 | ratings not filled |

Because 13 scenarios have no answer, this run is **not** a valid Track 2 result. The subset numbers are kept only as evidence.

## Failures and causes

1. **Gemini overload (13 scenarios).** 28 of 44 model calls failed with
   `503 UNAVAILABLE — "This model is currently experiencing high demand…"`. s02, s05, s07, s08, s13, s14, s16, s19, s20, s24, s26, s27, s28 failed on both attempts; s17 and s21 recovered on attempt 2. The app returned its normal 502 "AI service returned an unusable answer" to these requests (graceful degradation as designed). Not a parsing or prompt problem.
   Action: retry now waits up to 1 s after a 503/429 before the second attempt (`aiCall.ts`); re-run the benchmark at a quieter time.
2. **False positives in our own step check (defect, 7 of 9 guardrail removals).**
   - s21 (vegetarian + dairy allergy): all 6 recipes removed because steps said "mince the garlic" and `mince` is a meat word; the regeneration hit the same rule, giving 0 recipes and the 17.8 s p95.
   - s17 (gluten): "Simple Shrimp Pad Thai" removed because a step said "Add the noodles" although the ingredient was rice noodles.
   - The other 2 removals were correct (s23 vegan: chicken broth; butter).
   Fix: `checkRecipe` in `dietRules.ts` (ADR-035 updated) ignores verb-only words (`mince`) in steps and ignores step words that refer to an ingredient already checked by its full name; still rejects unlisted conflicting additions ("top with cheese") and conflicting titles. Regression tests use the s17/s21 shapes. Re-scoring run 1 with the new rule leaves its metrics unchanged (the false positives were removed before scoring, so they only cost recipes and latency).

## Next

Re-run all 28 scenarios on the fixed code (new record), then fill the rating sheet.
