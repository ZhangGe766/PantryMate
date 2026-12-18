# Web-preview smoke run of the main flow (not a Maestro / device E2E)

- Date: 2026-12-18
- Commit: 594dbbe
- Environment: Cloud dev container (Linux x86_64), Node v22.23.5, npm 10.9.9; no physical phone; app exported with `expo export --platform web` (react-native-web) and driven by Playwright 1.63.0 Chromium at 390×844; API running locally with `AI_PROVIDER=mock`, `AUTH_MODE=dev`
- Related: FR-F1-01/02/04, FR-F2-01/03, FR-F3-02..05, FR-F6-01/03/06 (UI wiring only)
- Script: [raw/2026-12-18/web-preview-flow.cjs](../raw/2026-12-18/web-preview-flow.cjs)
- Output: [raw/2026-12-18/web-preview-smoke.txt](../raw/2026-12-18/web-preview-smoke.txt); screenshots in [raw/2026-12-18/screens/](../raw/2026-12-18/screens/)

## Steps and result: PASS (16/16 steps, 0 page errors)
welcome → register (dev sign-in) → diet prefs (peanuts, halal) → empty home → add 5 items (manual dates, storage-reference date) → dashboard counts 1 expired / 2 expiring / 2 fresh → inventory → item detail → recipe ingredient picker (expiring pre-selected) → recipe results → recipe detail + save → saved list → mark discarded → profile shows "Halal · No peanuts" → add hub → empty AI review state.

## Limits
- Recipe content is **MOCK** data ("Demo AI data" banner visible). Not AI evidence.
- Camera, barcode scanner and notifications do not run in a desktop browser; they were not exercised.
- This is not one of the 5 Maestro device flows required by slide 9 Track 3. Those are **NOT RUN**.

## Failure history (kept as required)
- First run (same day, pre-commit): FAIL at "detail" — screens fired requests before the stored session was restored (401). Fixed in `src/lib/auth.tsx` (screens mount only after session restore).
- Second run: FAIL at profile check — partial profile update reset other fields (see unit record). Fixed before commit 594dbbe.
