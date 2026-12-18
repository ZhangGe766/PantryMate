# W8–10 real-service and phone checks — NOT RUN (steps prepared)

- Date prepared: 2026-12-18
- Code under test: commit `0eeb59e` or later on `claude/project-thread-tv06nx`
- Status: **NOT RUN.** Every row below stays NOT RUN until the tester runs it; results go in a new
  dated record (this file is not overwritten).
- Environment to record: phone model / Android version / Expo Go SDK, PC OS, Node version, Gemini model.

## A. Real Gemini + Supabase flow (PC)

`cd apps/api && git pull && npm install && npm run e2e:recognition`
(optional: `npm run e2e:recognition -- <folder of your own photos>`). Upload the printed output and
`apps/api/data/e2e-recognition-*.json`.

| ID | Check | Result |
|---|---|---|
| A1 | 401 / 400 / 415 contract | NOT RUN |
| A2 | each photo: 200, Zod-valid, < 10 s, ≤ 1 MB, photo stored under own folder, no freshness fields | NOT RUN |
| A3 | recognition alone writes no inventory items (HITL) | NOT RUN |
| A4 | owner can download stored JPEG | NOT RUN |
| A5 | confirmed candidates saved with storage-reference expiry and shown on dashboard | NOT RUN |
| A6 | test items and photos removed | NOT RUN |

## B. Phone: camera → AI → review → inventory (API with `AI_PROVIDER=gemini`, `DATA_BACKEND=supabase`)

| ID | Step | Pass if | Result |
|---|---|---|---|
| B1 | Add tab → photo → Take a photo of 2–3 real ingredients | candidates appear in < 10 s; banner is not "demo AI" | NOT RUN |
| B2 | Edit one name, delete one wrong item, add one missing | edits stay | NOT RUN |
| B3 | Before confirming, open Inventory | nothing new is there | NOT RUN |
| B4 | Add to inventory → Suggest dates → change one zone | date of the changed row clears | NOT RUN |
| B5 | Fill the date, Confirm & save | items appear once each in Inventory with chosen zone/date | NOT RUN |
| B6 | Choose from library instead of camera | same flow works | NOT RUN |

## C. Phone: reminders (put the app in the background for each wait)

Real expiry reminders fire days later at the chosen hour, so C2–C7 check the scheduled count shown at the
bottom of Settings → Reminders, and C8 checks delivery with the Device checks test reminder.

| ID | Step | Pass if | Result |
|---|---|---|---|
| C1 | Fresh install / first item save | system permission prompt appears once | NOT RUN |
| C2 | Add item expiring in 5 days (lead 3, day-of on) | "reminder(s) currently scheduled" +2 | NOT RUN |
| C3 | Change its expiry to 10 days | count unchanged (old cancelled, new scheduled) | NOT RUN |
| C4 | Settings: lead 0, Save | count = 1 per active future item; message shows new count | NOT RUN |
| C5 | Mark item consumed | count −1 (or −2) | NOT RUN |
| C6 | Delete another item | count drops | NOT RUN |
| C7 | Sign out → sign in again | count rebuilt for all active items | NOT RUN |
| C8 | Device checks → 15 s test reminder, background app | notification arrives | NOT RUN |
