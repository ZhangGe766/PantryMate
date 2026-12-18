# W8–10 phone checks — results (B: photo → AI → review → inventory; C: reminders)

Steps defined in [2026-12-18-w8-10-phone-and-real-ai-plan.md](2026-12-18-w8-10-phone-and-real-ai-plan.md) (B4 updated for the new review screen in `3e0b4c2`: editable storage days, zone, quantity, unit).

- Date: 2026-12-18
- Code: `d68358d` (PR 4 branch `claude/project-thread-tv06nx`), API restarted 16:49 UTC with `AI_PROVIDER=gemini` (`gemini-3.5-flash-lite`), `AUTH_MODE=supabase`, `DATA_BACKEND=supabase`; Expo started with `-c`
- Device: HONOR REA-AN00, Android 15, Expo Go SDK 58; PC Windows 11, Node v22.16.0
- Evidence: tester's report (no screenshots) plus the API's own AI request log `apps/api/data/ai-requests.jsonl` (excerpt below)

## B. Camera → AI → review → inventory

| ID | Step | Pass if | Result |
|---|---|---|---|
| B1 | Add → photo → Take a photo of 2–3 real ingredients | candidates in < 10 s; no "Demo AI data" banner | **PASS** — tester-reported; server log shows real Gemini calls (below) |
| B2 | Edit a name, delete a wrong row, add a missing one; change zone/quantity/unit | edits stay | **PASS** — tester-reported |
| B3 | Before confirming, open Inventory | nothing new | **PASS** — tester-reported |
| B4 | Add N to inventory → Suggest dates; change storage days; change one row's zone | date follows the days; changed-zone row's date clears | **PASS** — tester-reported |
| B5 | Fill dates, Confirm & save | items appear once each with chosen zone/date | **PASS (database evidence)** — see below; the tester did not report this step separately |
| B6 | Choose from library | same flow works | **NOT RUN on the phone.** Code inspection only: `pick()` and `shoot()` in `app/scan/photo.tsx` both call the same `analyse()` (compress → upload → review); the API side (non-camera JPEG files) is covered by `e2e:recognition` |

Server-side AI log during the B1–B4 session (16:49–17:02 UTC; raw lines are in the git-ignored log, values copied here):

| Time (UTC) | Kind | Latency | Attempts | Strict Zod-valid | Candidates |
|---|---|---|---|---|---|
| 16:53:00 | recognition | 2,895 ms | 1 | yes | 1 |
| 16:53:17 | recognition | 7,239 ms | 1 | yes | 1 |
| 16:53:37 | recipes | 3,724 ms | 1 | yes | 3 |
| 16:54:41 | recognition | 3,007 ms | 1 | yes | 1 |
| 16:57:37 | recognition | 5,470 ms | 1 | yes | 1 |

All 4 phone recognitions were under 10 s and schema-valid. Each returned 1 candidate; how many ingredients each photo held was not reported, so accuracy is not judged here (Track 1 benchmark is separate). A recipe request was also made from the review screen (not part of B1–B6).

### B5 database evidence

The tester asked Claude to check the remaining steps instead of running them by hand (17:10 UTC). Account B's rows created after 16:45 UTC, read over Supabase with RLS at about 17:12 UTC, matched against the API's AI log:

| AI recognition (UTC) | Item saved (UTC) | Name | Zone | Qty / unit | Expiry | Source |
|---|---|---|---|---|---|---|
| 16:46:48 | 16:49:43 | patato | fridge | 2 pcs | 2026-12-23 | reference |
| (16:53–16:57, 4 calls) | 16:59:14 | ginger | fridge | 2 pcs | 2026-12-19 | manual (typed by user) |
| 17:06:14 | 17:06:53 | tom yum kung flavored biscuit stick | pantry | 1 pcs | 2027-02-14 | reference |

Each name appears once (no duplicate inserts), quantities other than the default and both date sources are stored as chosen. That the rows came from the review screen (not manual add) is inferred from the timing and the `reference` source.

## C. Reminders

The tester did not run C1–C8 on the phone. What was checked instead:

| ID | Check | Method | Result |
|---|---|---|---|
| C1 | permission asked once | unit tests "asks on the first saved item only", "does not ask again after a refusal" | PASS (unit, mocked notifications API); phone NOT RUN (Expo Go already has the permission from PoC-5, so a first-run prompt cannot be seen without clearing Expo Go's data) |
| C2 | add → +2 reminders | unit "schedules a lead-time and an expiry-day reminder and remembers their IDs" | PASS (unit); phone NOT RUN |
| C3 | date change → count unchanged | unit "cancels the old IDs and schedules for the new date", "is idempotent when nothing changed" | PASS (unit); phone NOT RUN |
| C4 | lead 0 → 1 per item | unit "moves every active item to the new lead time" | PASS (unit); phone NOT RUN |
| C5 | consumed → count drops | unit "removes only that item's reminders" | PASS (unit); phone NOT RUN |
| C6 | delete → count drops | unit "also cancels reminders the map lost track of" | PASS (unit); phone NOT RUN |
| C7 | sign out / in → rebuilt | unit "sign-out clears everything", "new device / reinstall: builds reminders for all active items" | PASS (unit); phone NOT RUN |
| C8 | test reminder fires in background | — | NOT RUN in this round (it passed in PoC-5 on the same phone: 2/2 fired, 1/1 cancelled) |

Unit run: `cd apps/mobile && npx vitest run --reporter=verbose` at `f26dbef` on the Windows PC — 38/38 PASS ([raw](../raw/2026-12-18/w8-10/mobile-vitest-verbose-f26dbef.txt)). These tests replace `expo-notifications` with a fake, so they prove the scheduling logic, not that Android delivers the reminders.

No Android emulator, SDK or Maestro is installed on the PC, so the C steps were not automated on a device.

**Addendum 2026-12-19:** the sentence above was true when this record was written. An Android
emulator and Maestro were installed afterwards, and C1–C8 and B6 were run on the emulator:
[2026-12-19-emulator-reminders-b6.md](2026-12-19-emulator-reminders-b6.md) (all PASS on the
emulator; C8 test notifications arrived about 11–12 s late). Those are emulator results; the phone
rows above stay as they are.
