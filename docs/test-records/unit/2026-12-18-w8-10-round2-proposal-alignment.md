# W8–10 round 2: proposal alignment — AI review screen, Track 1 scoring, Postman contract

- Date: 2026-12-18
- Commit: `3e0b4c2` (branch `claude/project-thread-tv06nx`)
- Environment: cloud dev container, Linux x86_64, Node v22.23.5; Vitest 5.1.2; newman 6.2.3; Expo SDK 58 (export only, no phone)
- Why: the user asked to follow the proposal docx v0.3.0 in detail. Flow B (§3.6) says the user confirms
  each item "along with storage zone and an editable baseline shelf-life duration (USDA FoodKeeper reference)";
  the review screen only offered a date and fixed quantity 1. Table 3.5/3.7 name Postman, Render, EAS and
  Maestro, which were not in the repo yet.

## Commands and results

| Check | Command | Result | Raw |
|---|---|---|---|
| Mobile typecheck + tests | `cd apps/mobile && npx tsc --noEmit && npx vitest run` | **PASS 38/38** (+6 review-row tests) | [raw](../raw/2026-12-18/w8-10/round2-mobile-typecheck-vitest.txt) |
| API typecheck + tests + coverage | `cd apps/api && npx tsc --noEmit && npx vitest run --coverage` | **PASS 87/87** (+5 scoring tests); lines 90.66 %, `src/eval` 100 % lines | [raw](../raw/2026-12-18/w8-10/round2-api-vitest-coverage.txt) |
| Android JS bundle export | `EXPO_OFFLINE=1 CI=1 npx expo export --platform android` | PASS (compiles only) | [raw](../raw/2026-12-18/w8-10/round2-mobile-android-export.txt) |
| Postman contract suite | API started with `AUTH_MODE=dev DATA_BACKEND=memory AI_PROVIDER=mock`, then `newman run postman/PantryMate.postman_collection.json -e postman/local-dev.postman_environment.json --working-dir postman` | **PASS: 34 requests, 66 assertions, 0 failures** | [raw](../raw/2026-12-18/w8-10/postman-newman-local-memory-mock.txt) |
| Production build | `npm run build && node dist/server.js` (memory/mock), `GET /health`, `GET /references/shelf-life?…name=yogurt` | PASS: health 200, FoodKeeper match Yogurt 7 days | console only |
| bench:recognition `--rescore` | synthetic one-photo file | prints metrics table (tool smoke only, not a benchmark) | console only |

The first newman attempt failed 99 assertions because the generated collection used a URL object that
newman could not resolve ("request url is empty") — a defect in the collection, fixed by using URL strings
before the passing run above. No product code changed between the two runs.

**Limits of this evidence.** The Postman run used dev tokens, in-memory data and **mock AI**: it proves
the REST/auth contract (401/400/404/415, HITL, no freshness fields), not Supabase or Gemini behaviour.
The same collection can be run against the real backend with a Supabase token (`npm run token`,
`postman/real-supabase.postman_environment.example.json`) — **NOT RUN**.

## NOT RUN

- Track 1 benchmark with 50–60 own labelled photos (tooling and labelling guide ready: [README](../ai-benchmark/README.md)).
- Postman suite against real Supabase + Gemini; `e2e:recognition`; phone checks ([steps](../notifications/2026-12-18-w8-10-phone-and-real-ai-plan.md)).
- Render deploy and EAS APK build (configs added; need your Render / Expo accounts).
