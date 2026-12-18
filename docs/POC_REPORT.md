# PoC Report (weeks 1–3)

Gate rule (proposal §3.5, defense deck slide 8): all five PoCs must pass on a **physical phone** before week-4 feature coding. Results are only recorded from real runs.

## Summary (2026-12-18, device run on HONOR REA-AN00 / Android 15 / Expo Go SDK 58)

Record: [test-records/poc/2026-12-18-poc-1-3-5-device.md](test-records/poc/2026-12-18-poc-1-3-5-device.md)

| PoC | Status | Evidence | Open items |
|---|---|---|---|
| PoC-1 RN + Expo | **PASS** | Booted in Expo Go, dev account created, tabs and Device checks open, API ping ok | iOS not tested |
| PoC-2 Supabase | **PASS** | Real free Supabase project: `npm run poc:supabase` 29/29 (401 for missing/tampered/wrong tokens, valid token 200, RLS cross-account isolation via API and direct, private Storage bucket). Phone sign-in, session persistence and account switch tester-reported without screenshots. [Record](test-records/poc/2026-12-18-poc-2-supabase-real.md) | Sign-up with e-mail confirmation and iOS not tested |
| PoC-3 Camera & barcode | **PASS** | 3/3 photos 2.2–2.3 MB → 65–82 KB (260–302 ms); 6/6 EAN-13 food barcodes decoded, digits match | UPC-A not tested |
| PoC-4 Gemini | **PASS** | 11/11 real calls schema-valid; recognition mean 4.3 s, recipes max 9.1 s; malformed output → 502. [Record](test-records/poc/2026-12-18-poc-4-gemini.md) | Used web sample photos (Wikimedia Commons), not real kitchen photos; model switched to gemini-3.5-flash-lite because Flash models were overloaded (ADR-024) |
| PoC-5 Local notifications | **PASS** | 2/2 alerts fired in background; cancel by ID 1/1 | Runs on Expo Go's default channel because creating the `expiry-reminders` channel crashes in Expo Go on this phone (handled by fallback); re-check in an EAS dev build |

Three defects were found and fixed during the run (log placement, notification-channel crash, 0-byte file size); see the record.

**Gate: PASSED (2026-12-18)** — all five PoCs pass: PoC-1/3/5 on a physical Android phone, PoC-4 with real Gemini calls, PoC-2 against a real Supabase project. Caveats: Android only (no iOS device); PoC-4 used web sample photos; PoC-2 phone steps are tester-reported without screenshots.

## Earlier status (2026-12-18, commit 594dbbe, before device run)

Record: [test-records/poc/2026-12-18-poc-status.md](test-records/poc/2026-12-18-poc-status.md)

| PoC | Status | What exists | What is missing |
|---|---|---|---|
| PoC-1 RN + Expo | NOT RUN on device | Expo SDK 58 app, 5 tabs, Android bundle compiles | Boot on the user's phone via Expo Go |
| PoC-2 Supabase | BLOCKED | Verifier slot + 401 handling, repository interface, draft tables | Security owner's Supabase Auth/JWT verifier, RLS policies, Storage bucket |
| PoC-3 Camera & barcode | NOT RUN on device | Compression to ≤1024 px JPEG q0.7, barcode screen with PoC log | Phone + 5 retail food barcodes |
| PoC-4 Gemini | NOT RUN (no key) | Gemini provider, Zod strict/lenient validation, 1 retry, timeout, run script | `GEMINI_API_KEY`; 5–10 sample kitchen photos |
| PoC-5 Local notifications | NOT RUN on device | Scheduler with item→ID map, test alerts, cancel by ID | Phone run, app in background |

**Gate: not passed.** Week-4+ code was written against interfaces and test doubles so it can continue, but no feature is claimed as device-verified.

## How to run each device check

Start the API and the app as described in the README, then open **Profile → Device checks**. The screen shows device model, OS, Expo SDK and a log; copy the log into a new record `docs/test-records/poc/YYYY-MM-DD-poc-N.md` using the template in `docs/test-records/README.md`.

### PoC-1
1. Open the app in Expo Go. Pass if it boots to Welcome, you can create a dev account, and all five tabs open.
2. Record phone model, OS version, Expo Go version and the "Environment" lines on the Device checks screen.

### PoC-3
1. "Take photo and compress" three times (one close-up, one wide, one low light). Pass if every line ends in `PASS <1MB`.
2. "Barcode decode test": scan at least 5 different retail food packages (mix EAN-13 and UPC if available). Pass if ≥ 5 distinct codes appear in the list and match the printed digits. Note any package that would not scan.

### PoC-4
```bash
cd apps/api
GEMINI_API_KEY=... npx tsx scripts/poc-gemini.ts ./poc-photos 5
```
Put 5–10 of your own kitchen photos in `apps/api/poc-photos/` (not committed). The script prints a summary (latency mean/p95/max, valid count, malformed-output fallback) and saves raw outputs to `apps/api/data/poc4-*.json`. Pass if every call returns valid JSON in < 10 s and the fallback line says `handled: 502`.

### PoC-5
1. "Schedule test in 15 s", then press Home to background the app. Pass if the alert appears.
2. "Schedule test in 60 s", then "Cancel last scheduled test". Pass if the log says `still scheduled: no (PASS)` and nothing appears after 60 s.
3. Repeat on Android and (if available) iOS; record OS version and whether battery saver was on.

### PoC-2
Implemented in-house since 2026-12-18 (ADR-027/028). Steps in Chinese: [SUPABASE_SETUP_ZH.md](SUPABASE_SETUP_ZH.md). Create the free Supabase project, run `supabase/migrations/0001` and `0002` in the SQL Editor, create two test accounts, then `cd apps/api && npm run poc:supabase`. Pass = every check PASS, including the cross-account RLS and Storage checks, plus the phone sign-in / session / account-isolation steps in section 7 of that guide.
