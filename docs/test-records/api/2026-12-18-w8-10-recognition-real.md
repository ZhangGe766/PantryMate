# W8–10 recognition flow on real Gemini + real Supabase (`npm run e2e:recognition`) — 3 runs

- Date: 2026-12-18 (runs at 16:36, 16:37, 16:39 UTC)
- Code: `0eeb59e` script (runs 1–3); script fix `7721f81` after run 2 (see below)
- Environment: tester's Windows PC, Node v22.16.0; model `gemini-3.5-flash-lite` (default thinking level);
  Supabase project `ismodamhrjyszglxblui`; test account masked `z***@Gmail.com`
- Input: the 6 PoC-4 web sample photos (`raw/2026-12-18/poc4/photos`, sources listed there) — **not** the
  Track 1 benchmark set
- Raw output: [run 1](../raw/2026-12-18/w8-10/e2e-recognition-run1-output.txt), [run 2](../raw/2026-12-18/w8-10/e2e-recognition-run2-output.txt),
  [run 3](../raw/2026-12-18/w8-10/e2e-recognition-run3-output.txt); JSON with per-call logs in the same folder

## Result: FAIL (12/13, 12/13, 10/13) — flow correct, model latency/availability not

| Check group | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Contract 401 / 400 / 415 | 3/3 | 3/3 | 3/3 |
| Recognition per photo (200, Zod-valid, < 10 s, ≤ 1 MB, stored in own folder, no freshness fields) | 5/6 (p05 timeout) | **6/6** | 3/6 (p01, p05 timeout; p04 Gemini 503 "high demand") |
| HITL: recognition writes no items | PASS | PASS | PASS |
| Owner can download the stored JPEG | PASS | PASS | PASS |
| Confirm → items saved and on dashboard | PASS | **FAIL** (script defect) | PASS |
| Cleanup | PASS | PASS | PASS |

Over all 18 Gemini calls (computed from the saved JSON logs):

| Metric | Value | Track 1 target |
|---|---|---|
| Usable answers | 14/18 (77.8 %): 3 timeouts at 15 s, 1 HTTP 503 | 100 % no crash |
| Strict Zod-valid among usable answers | 14/14 | 100 % |
| Latency of usable answers | mean 5,570 ms, p95 9,281 ms, max 9,281 ms | mean ≤ 5 s, p95 ≤ 10 s |
| Latency of all calls (failures at their cut-off) | mean 7,368 ms, p95 15,010 ms | — |

These photos are web samples and 18 calls is a smoke run, so this is **not** the Track 1 result, but it shows
the latency target is at risk with the current model settings.

## Failures and actions

1. **Run 2 confirm FAIL — script defect, not product.** The script saved the candidate "salt" (category
   "other", no storage reference) without a date; the API correctly answered 400 (expiry date required,
   FR-F3-01). The app makes the user type a date in this case. Fixed in `7721f81` (script types a date when
   there is no reference). Run 3 passed this check only because its first
   candidate was "carrot", which has a reference; a run of the fixed script with a no-reference candidate is
   still NOT RUN.
2. **Timeouts and 503 from Gemini.** The app already degrades correctly (504/502 with "retry or enter items
   manually", nothing saved). Actions: (a) upload to Storage now runs in parallel with the model call
   (`450c9bb`), removing the upload time from each request; (b) measure `GEMINI_THINKING_LEVEL=MINIMAL`
   against the default with `npm run bench:recognition` on the same photos before deciding (ADR-024 follow-up).
3. **Orphan photos — product defect found by these runs.** When recognition failed, the photo had already
   been uploaded but its path was never returned, so nothing could delete it (run 1 left 1, run 3 left 3 in
   the test account's folder). Fixed in `450c9bb`: a failed recognition deletes its photo; `e2e:recognition`
   now also checks the folder count is unchanged. Not yet re-run on the real project (NOT RUN). The 4 orphan
   files from these runs are still in the test account's `ingredient-photos` folder.

## Run 4 — after `450c9bb` (parallel upload + delete photo on failure), commit `ee2036b`

- Date: 2026-12-18 16:48 UTC, same PC, model, project and photos. Raw: [run 4](../raw/2026-12-18/w8-10/e2e-recognition-run4-output.txt), [JSON](../raw/2026-12-18/w8-10/e2e-recognition-2026-12-18T16-48-11-594Z.json)
- Result: **FAIL 13/14.** Contract 3/3; recognition 5/6 (p04 → Gemini HTTP 503 "high demand", app returned 502 AI_UNAVAILABLE); HITL, owner download, confirm (egg 21 d, parsley 2 d → 201, on dashboard), cleanup: PASS.
- **Orphan-photo fix verified:** new check `no-orphan-photos` PASS — folder count returned to 4 after the failed p04 call, i.e. the failed recognition left no file. The 4 files are the leftovers from runs 1 and 3 (before the fix).
- Gemini calls: 6, usable 5, strict-valid 5/5; usable latency mean 5,801 ms, p95/max 8,652 ms (upload no longer adds to each request).
- The no-reference date path of the fixed script was not exercised again (first candidates egg and parsley both have references) — still NOT RUN.
