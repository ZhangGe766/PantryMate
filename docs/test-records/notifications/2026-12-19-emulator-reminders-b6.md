# Emulator run: reminder steps C1–C8 and B6 (library photo) — 2026-12-19

**These are EMULATOR results, not real-device results.** They add evidence for the steps that the
tester did not run on the phone (`2026-12-18-w8-10-phone-results.md`, C1–C8 and B6). They do not
replace a phone run, and PoC-5 on the real phone stays the reference for background delivery.

## Environment

| Item | Value |
|---|---|
| Date / time zone | 2026-12-19, 03:49–04:14, Asia/Shanghai (UTC+8), PC and emulator clock |
| Emulator | Android Emulator 37.3.10.0, AVD `pm35` (Pixel 6 profile, 2 GB RAM), system image `android-35;google_apis;x86_64`, build `AE3A.240806.043`, WHPX; from C8 on started headless (`-no-window -gpu swiftshader_indirect`) |
| App host | Expo Go 58.0.7 (official APK from expo-go-releases), Expo SDK 58.0.0, Metro on port 8082 |
| Code under test | branch `claude/project-thread-f615d5`, HEAD `042bf7f`. C1–C7: no uncommitted app changes at run time (all working-tree edits are dated 04:00 or later). C8 and B6: the working tree also held another session's uncommitted UI edits (ItemForm, DateField, ItemRow, toasts, i18n). None of them touch `src/notifications/*`, `app/settings/poc.tsx`, `app/settings/notifications.tsx`, `app/scan/photo.tsx` or `app/scan/confirm.tsx`. `git diff 88e94b7 042bf7f` is empty for `src/notifications` and `app/settings`. |
| API | local `apps/api`, port 4001, `AUTH_MODE=dev`, `DATA_BACKEND=memory` (dev data file), AI provider Gemini `gemini-3.5-flash-lite` (real calls). No Supabase, no real account. |
| Test accounts | dev-mode sign-in with throw-away addresses `runN@pantrymate.test` (dev mode does not check passwords; nothing is stored on Supabase) |
| Driver | Maestro CLI 2.14.0, Java 21, flows in `maestro/emulator/` |
| Node | v22.16.0 |

## How to rerun

```powershell
# API (dev auth, memory data) and Metro for the emulator, in two terminals
$env:PORT='4001'; $env:AUTH_MODE='dev'; $env:DATA_BACKEND='memory'; npm run dev          # apps/api
$env:EXPO_NO_DOTENV='1'; $env:EXPO_PUBLIC_API_URL='http://10.0.2.2:4001'; npx expo start --port 8082   # apps/mobile
# fresh app state, then the flows with a new e-mail each run
adb shell pm clear host.exp.exponent
maestro test -e EMAIL=runN@pantrymate.test 00-open-and-sign-in.yaml      # in maestro/emulator
maestro test -e EMAIL=runN@pantrymate.test 11-reminders-c1-c3.yaml
maestro test -e EMAIL=runN@pantrymate.test 12-reminders-c4-c5.yaml
maestro test -e EMAIL=runN@pantrymate.test 13-reminders-c6-c7.yaml
maestro test 20-c8-test-notification.yaml
adb push <photo> /sdcard/Pictures/ ; then media-scan it ; maestro test 30-b6-library-photo.yaml
```

Keep `--test-output-dir` outside the repository: Metro watches the repo, and screenshots written
inside it made the app reload in the middle of a run (see "Run history").

## Results (run 14 — the first complete run)

Reminder counts are the app's own "N reminder(s) currently scheduled on this phone." line, which is
`getAllScheduledNotificationsAsync().length`. Defaults: 3 days before + on the expiry day, 09:00.

| Step | Action | Expected | Observed | Result | Evidence |
|---|---|---|---|---|---|
| C1 | First item saved on a fresh install | Android asks for notification permission once | Prompt "Allow Expo Go to send you notifications?" appeared on the first save; tapped Allow. No prompt on the edit save (asserted) or the two later item saves | PASS (emulator) | `c1-permission-prompt.png` |
| C2 | Add "C2 Milk", expiry +5 days | +2 reminders | 2 | PASS (emulator) | `c2-count-2.png` |
| C3 | Edit its expiry to +10 days | count unchanged (old ones replaced) | 2 | PASS (emulator) | `c3-count-still-2.png` |
| C4 | Reminders: lead 3 → 0, Save | 1 per active item; message shows new count | "Saved. 1 reminder(s) scheduled on this phone." and count 1 | PASS (emulator) | `c4-lead-0-count-1.png` |
| C4b | Add "C6 Bread" (+6) and "C7 Eggs" (+7) | 3 | 3 | PASS (emulator) | `c4b-three-items-count-3.png` |
| C5 | Mark "C2 Milk" used up | 2 | 2 | PASS (emulator) | `c5-consumed-count-2.png` |
| C6 | Delete "C6 Bread" (confirm dialog) | 1 | 1 | PASS (emulator) | `c6-deleted-count-1.png` |
| C7 | Sign out, sign in again | sign-out clears; sign-in rebuilds from server inventory | 1 after sign-in | PASS (emulator) | `c7-after-sign-in-count-1.png` |
| C8a | Device checks → "Schedule test in 15 s", Home key | notification shows while the app is in the background | Shown in the shade with body "Scheduled 15s earlier at 4:02:59 AM". Posted at 04:03:26 (Android `when`), about 27 s after scheduling, so about 12 s later than asked | PASS (emulator), with delay noted | `c8-fired-in-background.png` |
| C8b | "Schedule test in 60 s" then "Cancel last scheduled test" | not in the OS list afterwards | App log: "Cancelled … still scheduled: no (PASS)" | PASS (emulator) | `c8-cancelled.png` |
| B6 | Add → Recognise from a photo → Choose from library → pick `p01.jpg` (egg, parsley, salt, black pepper) | same analyse path as the camera; review screen with candidates | Android photo picker opened; after picking, "Analysed in 7.0 s · photo 163 KB" and 4 candidates: egg 99 %, salt 95 %, black pepper 95 %, parsley 98 % (4 of 4 labels). Nothing saved | PASS (emulator) | `b6-picker.png`, `b6-review-screen.png` |

Screenshots: `docs/test-records/notifications/screenshots/2026-12-19-emulator/`.
Maestro console output: `docs/test-records/raw/2026-12-19/emulator/run14-*.txt`.

### C8 timing in detail

Three background test notifications were seen on the emulator (values read from
`adb shell dumpsys notification --noredact` during the session):

| Scheduled (app log / body) | Posted (`when`) | Delay | Asked |
|---|---|---|---|
| ≈04:01:05 (Maestro tap finished 04:01:06) | 04:01:32 | ≈27 s | 15 s |
| 04:02:59 | 04:03:26 | ≈27 s | 15 s |
| 04:06:35 | 04:07:01 | ≈26 s | 15 s |

So on this emulator every 15 s test arrived about 11–12 s late. PoC-5 on the real phone measured the
same test separately (see `docs/test-records/poc/`). Real reminders fire days ahead at 09:00, so a
delay of this size does not change C2–C7, but it is recorded as observed.

The Maestro assertion in `20-c8-test-notification.yaml` ("PantryMate test reminder is visible")
matched an older, already-shown test notification in two of the runs (it passed 2–3 s after
scheduling). The flow now clears the shade first; the PASS above rests on the `when` times and the
screenshot body time, not on that assertion alone.

## Run history (failures kept)

| Run | Result | Cause |
|---|---|---|
| 1–3 | flow errors | flow authoring: date script syntax, `hideKeyboard` did not close the keyboard, scrolling with the keyboard open |
| 4 | C4 FAIL (2 instead of 1) | test data, not the app: the dev API keeps data in a file and the same e-mail still had run 3's "C2 Milk", so 2 items × 1 reminder = 2. Fixed by a new e-mail per run |
| 5, 8, 9 | stopped | "device offline" from adb in the middle of the run |
| 6 | stopped | Metro reloaded the app at about 03:19, probably because another session merged and committed on this branch at 03:19 and Maestro was also writing screenshots inside the repo; after the reload the app showed "Cannot reach the PantryMate server" once |
| 7 | stopped | delete dialog button is "DELETE" (upper case) — flow fixed |
| 10–12 | stopped | adb lost the device ("device not found"); run 11 also found the UI switched to 简体中文 for unknown reasons. During run 12 the emulator shut down (its log shows a normal shutdown, cause not established) |
| 13 | stopped | keyboard covered the label the flow tapped — flow fixed |
| 14 | **PASS** C1–C7, then C8 and B6 | headless emulator, flows split in four parts, output outside the repo |

Two app warnings seen in Metro during these runs (not failures, recorded for follow-up):

- `setNotificationChannelAsync failed … NullPointerException` in Expo Go; the app falls back to
  Expo Go's own channel (`channel: fallback` in the Device checks log). Notifications were still shown.
  This should be checked again in a development build, where the app owns its channel.
- `expo-notifications functionality is not fully supported in Expo Go` (expected in Expo Go).

## What this does not cover

- Real-device behaviour (battery saver, OEM background limits): not covered here; PoC-5 on the phone.
- Reminders firing on their real dates at 09:00: not waited for (would take days).
- A development build or APK: NOT RUN; all runs are inside Expo Go.
- iOS: NOT RUN.
