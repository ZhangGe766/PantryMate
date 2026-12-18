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
| B5 | Fill dates, Confirm & save | items appear once each with chosen zone/date | NOT RUN |
| B6 | Choose from library | same flow works | NOT RUN |

Server-side AI log during the B1–B4 session (16:49–17:02 UTC; raw lines are in the git-ignored log, values copied here):

| Time (UTC) | Kind | Latency | Attempts | Strict Zod-valid | Candidates |
|---|---|---|---|---|---|
| 16:53:00 | recognition | 2,895 ms | 1 | yes | 1 |
| 16:53:17 | recognition | 7,239 ms | 1 | yes | 1 |
| 16:53:37 | recipes | 3,724 ms | 1 | yes | 3 |
| 16:54:41 | recognition | 3,007 ms | 1 | yes | 1 |
| 16:57:37 | recognition | 5,470 ms | 1 | yes | 1 |

All 4 phone recognitions were under 10 s and schema-valid. Each returned 1 candidate; how many ingredients each photo held was not reported, so accuracy is not judged here (Track 1 benchmark is separate). A recipe request was also made from the review screen (not part of B1–B6).

## C. Reminders

NOT RUN yet.
