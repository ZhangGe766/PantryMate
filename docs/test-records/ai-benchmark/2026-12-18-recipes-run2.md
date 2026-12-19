# Track 2 recipe benchmark — run 2 (real Gemini): FAIL / incomplete

- Date: 2026-12-18 (started 17:53:00 UTC, about 10 minutes after run 1)
- Commit: `447ff20` (step-check fix + 503 back-off), worktree on the developer PC
- Environment: Windows 11 Home China 10.0.26300, Node v22.16.0; `gemini-3.5-flash-lite`, timeout 15 000 ms, default thinking level; 8 s pause between scenarios
- Command: `npm run bench:recipes -- --pause-ms 8000`; pre-check `npx vitest run` → 107/107
- Raw files: [result JSON](../raw/2026-12-18/ai-benchmark/bench-recipes-2026-12-18T17-53-00-763Z.json), [console](../raw/2026-12-18/ai-benchmark/bench-console-run2.txt), [rating sheet (empty)](../raw/2026-12-18/ai-benchmark/bench-recipes-2026-12-18T17-53-00-763Z-ratings.csv); `--rescore` reproduces the numbers (cloud container).

## Result

| Metric | Value | Target | |
|---|---|---|---|
| Scenarios answered | 7 / 28 | all | **FAIL** |
| Expiring utilisation | 100 % (21/21) | ≥ 85 % | answered subset only |
| Compliance | 100 %, 0 violations (automatic) | 0 | answered subset; human review NOT RUN |
| Grounding | 100 % | ≥ 85 % | answered subset |
| JSON validity | 100 % (7/7 answers received) | 100 % | 38 calls returned no answer |
| Latency mean / p95 | 10 247 / 12 866 ms | ≤ 8 000 / ≤ 12 000 ms | **FAIL** |
| Practicality | NOT RUN | ≥ 4.0 | — |

Guardrail removals: 0 (the run-1 false positives did not recur; s17 and s21 were among the failed scenarios, so the fix is only verified by unit tests on the run-1 shapes).

## Failures and causes

- 45 model calls: 30 returned HTTP 503 `UNAVAILABLE` ("model is currently experiencing high demand"), 8 were aborted at the 15 s limit, 7 answered.
- Scenario level (AI log): 13 scenarios ended with 503 on both attempts (app returned 502), 8 with timeout (app returned 504).
- Answered calls were slow (4.8–12.9 s) compared with run 1 (2.7–8.3 s) under the same model, which points to Gemini service load rather than our prompt; this is an inference, not measured.

## Conclusion and next action

Gemini `gemini-3.5-flash-lite` was overloaded during both runs (2026-12-18 ≈ 17:40–18:00 UTC). No valid Track 2 result yet. Next: re-run all 28 scenarios at a quieter time (new record); if 503s persist, compare `GEMINI_THINKING_LEVEL=MINIMAL` and record the model's availability as a risk (the proposal's latency target depends on it).
