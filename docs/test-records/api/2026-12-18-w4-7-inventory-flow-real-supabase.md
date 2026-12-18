# W4–7 inventory business flow — REAL Supabase + LIVE Open Food Facts

- Date: 2026-12-18 (run 16:07:42 UTC; user-local today = 2026-12-18, Asia/Bangkok profile time zone)
- Commit: `23b9c82` (PR 3 branch `claude/project-thread-w11kld`)
- Environment: Windows 11 PC, Node v22.16.0, home network (no proxy); Supabase free project (same as PoC-2, migrations 0001 + 0002, no new migrations on this branch); test account A from the git-ignored `apps/api/.env`; no secret key (barcode cache writes off)
- Command: `cd apps/api && npm run e2e:inventory`
- Script: [`apps/api/scripts/e2e-inventory.ts`](../../../apps/api/scripts/e2e-inventory.ts)
- Raw output: [console](../raw/2026-12-18/e2e-inventory-supabase-run1-output.txt), [JSON (email masked, no tokens)](../raw/2026-12-18/e2e-inventory-supabase-2026-12-18T16-07-42-026Z.json)

## Result: **PASS 41/41** (first run, no retries)

| Group | Checks | Result |
|---|---|---|
| profile | diet/allergy save + re-read; unknown diet 400; bad time zone 400 | 3/3 |
| reference | dairy/fridge category estimate 7 days (labelled not FoodKeeper); Greek yogurt → FoodKeeper "Yogurt" 7–14 days; milk in fridge → `use_by`, no invented date; meat/pantry → no reference | 4/4 |
| crud | 5 creates across Fridge/Freezer/Pantry; invalid zone, impossible date, missing date → 400; quantity 7.5; date edit reclassifies; consumed; discarded; closed item edit → 409; delete 204 then 404 | 15/15 |
| dashboard | yesterday → expired (−1); today → expiring_soon (0); +3 → expiring_soon; +4 → fresh; nearest expiry first; counts grow correctly; fridge filter; consumed/discarded leave active list and appear in history | 9/9 |
| barcode | invalid check digit 400; Nutella control 3017620422003 found via Open Food Facts (2960 ms, 1805 ms); 6 real PoC-3 codes: 1 found (8850389115572, beverage), 5 → 404 `found:false` with barcode kept, none 5xx; manual entry keeps barcode; re-scan finds own item (`my_items`, 215 ms) | 10/10 |
| cleanup | 0 `[E2E]` items left | 1/1 |

Notes:
- The second Nutella lookup came from Open Food Facts again, not cache, because no secret key is configured; the check accepts this.
- Open Food Facts coverage of the tester's real Thai/Chinese retail products is low (1 of 6). The app's own-items lookup covers repeat scans.
- Dashboard "before" counts showed 1 expiring_soon item already in account A (created by the tester during PoC-2 phone checks); the script only measures the change.

## Phone checks, run 1 (Expo Go SDK 58, HONOR REA-AN00, Android 15, commit `23b9c82`)

Run 23:15–23:20 Asia/Bangkok (16:15–16:20 UTC). The phone was signed in as test account **B** (confirmed by reading both accounts' rows over Supabase with RLS). Screenshots: [01 manual add](../poc/screenshots/2026-12-18/w4-7-01-manual-add-milk.jpg), [02 rescan not found](../poc/screenshots/2026-12-18/w4-7-02-rescan-not-found.jpg), [03 FoodKeeper reference](../poc/screenshots/2026-12-18/w4-7-03-reference-greek-yogurt.jpg), [04 inventory](../poc/screenshots/2026-12-18/w4-7-04-inventory.jpg).

| Check | Expected | Result |
|---|---|---|
| 1 Manual add | Milk, Fridge, "+3 days" → Expiring Soon on the dashboard | **PASS** — "Milk · Expires in 3 days · Fridge · Dairy" under EXPIRING SOON (screenshot 01) |
| 2 Scan → manual save → rescan | Second scan of the same package finds the saved item (`my_items`) | **FAIL** — second scan showed "No product found for 8858223030586" (screenshot 02) |
| 3 Storage reference | Greek yogurt / Dairy / Fridge → about one week ahead, source shown | **PASS** — 2026-12-25 filled, note "USDA FoodKeeper, Yogurt: 7–14 days in the fridge (suggested: 7 day(s), the shorter time)", source switched to *Storage reference* (screenshot 03) |

### Check 2 diagnosis

Account B's rows in Supabase: `薯片`, category snacks, **barcode `818003030586`**, created 16:16:56 UTC. The rescan sent `8858223030586`. So the item *was* saved with a barcode and the own-items lookup worked as designed; the first scan had been **misread**. `818003030586` is a 12-digit UPC-A that shares the tail `3030586` with the real EAN-13 and happens to pass the GS1 check digit, so neither the app nor the API could reject it. The scanner accepted the first decoded frame.

Fix (ADR-031, `apps/mobile/src/lib/barcode.ts`, `app/scan/barcode.tsx`): the scanner now looks up a code only after the same check-digit-valid code is decoded in 2 frames within 1.5 s; "Scan again" clears earlier reads. Unit tests `src/lib/barcode.test.ts` replay the misread (mobile 13/13 tests, typecheck clean).

## Phone retest of check 2 (commit `38da2f7`, same phone, account B)

Run about 23:27 Asia/Bangkok (16:27 UTC). Steps: tester deleted the wrongly coded `薯片` row, scanned the same bag (not found, manual entry, saved), then scanned it again.

| Check | Expected | Result |
|---|---|---|
| 2 Scan → manual save → rescan | Second scan opens the form filled from the saved item | **PASS** — tester-reported ("it opened the form directly"), no screenshot |

Database check after the retest (account B, read over Supabase with RLS, 16:28 UTC): the old `818003030586` row is gone; `薯片` · snacks · barcode **`8858223030586`** · created 16:27:28 UTC. This confirms the barcode was decoded correctly this time; the "opened the form" outcome itself rests on the tester's report.

## Verdict

Real Supabase flow 41/41 PASS; phone checks 3/3 PASS after one defect (single-frame barcode misread) was found and fixed.
