# UI in English, Simplified Chinese and Thai (ADR-034): automated checks

- Date: 2026-12-18
- Commit: 874274d (branch `claude/project-thread-f615d5`, stacked on PR 4 `claude/project-thread-tv06nx` at 595b9dc)
- Environment: cloud dev container (Linux x86_64), Node v22.23.5, Expo SDK 58 (`expo-localization` ~58.0.5 added), TypeScript 6.0, Vitest 5.1.2, Playwright Chromium (pre-installed); no physical phone
- Related: SRS §2.2 (revised 0.4), SDD ADR-034, FR-F4-02/03 (reminder text and rescheduling), CLAUDE.md food-safety wording

## 1. Type check — PASS
`cd apps/mobile && npx tsc --noEmit` → no output, exit 0. zh.ts and th.ts are typed as `Messages` (the shape of en.ts), so a missing key fails here.

## 2. Unit tests — PASS 45/45 (was 38; +7 in `src/i18n/i18n.test.ts`)
`cd apps/mobile && npx vitest run` → `Test Files 6 passed (6) · Tests 45 passed (45)`.
New checks: zh/th have exactly the en keys; no text is empty or contains `undefined`/`NaN`; each language has exactly one "safe to eat" mention and it is the negated disclaimer; phone-language detection (zh-Hans-CN, zh-TW → zh; th-TH → th; fr-FR → en; empty → en); date format per language; API error codes translated, unknown codes keep the server text; reminder text per language and a language change alters the reminder signature (so reminders are rescheduled). The existing review-row and reminder tests still pass in English.

## 3. Android JS bundle — PASS (compile only)
`npx expo export --platform android --output-dir /tmp/pm-export` → `entry-06b5a97e….hbc (4.8MB)`. (cdp.expo.dev is blocked by the container proxy; this does not affect the export.)

## 4. Web-preview language smoke — PASS 36/36, 0 page errors (not a device test)
- Setup: API `AUTH_MODE=dev DATA_BACKEND=memory AI_PROVIDER=mock`; app `expo export --platform web` served by [serve.cjs](../raw/2026-12-18/i18n/serve.cjs); script [flow.cjs](../raw/2026-12-18/i18n/flow.cjs); browser locale set to zh-CN, th-TH and en-US in turn (stands in for the phone language), 390×844.
- Per language: welcome page appears in the browser language without any choice → register (incl. short-password error) → diet → empty home → add item with storage reference → home → inventory → expired item detail → recipe picker, results, detail (mock AI) → add hub, reminder settings, empty review page → profile → language page → switch to another language → reload (choice kept).
- Output: [web-i18n-smoke.txt](../raw/2026-12-18/i18n/web-i18n-smoke.txt); every page's visible text: [page-texts.json](../raw/2026-12-18/i18n/page-texts.json); screenshots: [screens/](../raw/2026-12-18/i18n/screens/).
- Leftover-English scan of the zh/th page texts: only expected English remained — mock recipe content (English by design), the names "English"/"PantryMate"/"USDA FoodKeeper"/"AI", item names typed in English, the email address, the default unit "pcs", and "App" in a Chinese sentence.
- Failure history (kept): run 1 FAIL at "inventory" in all three languages — the script's reference item (Milk) gets FoodKeeper's "use the package date" instruction, so no date was filled and the form correctly refused to save (script assumption, not an app defect; switched to Tomatoes). Run 2 FAIL at "en recipes" — the script clicked the first text containing "Demo", which in English is the demo-data banner (script defect; now clicks the first recipe card). Run 3 PASS 36/36.

## 5. Follow-up: language switch inside Settings — PASS 6/6, 0 page errors (web preview, not a device test)
User request (same day): put the language switch in Settings. The fifth tab is now **Settings / 设置 / ตั้งค่า** with a gear icon; its "⚙ Settings" section starts with a Language card ("Language · 语言 · ภาษา", readable whatever language is active) with English / 简体中文 / ไทย chips that switch at once, plus a link to the full page (follow phone setting).
- Typecheck PASS; mobile tests 45/45 PASS (no logic change).
- Script [settings.cjs](../raw/2026-12-18/i18n/settings.cjs), browser locale zh-CN: register → Settings tab found by its label 设置 → switch to ไทย → switch to English → reload keeps English → "more options" page → back to follow phone (Chinese). Output [web-settings-language.txt](../raw/2026-12-18/i18n/web-settings-language.txt); screenshots `screens/settings-{zh,th,en}.png`.

## Not covered (NOT RUN)
- Real phone (Expo Go, Android): language follows the phone setting, Thai/Chinese rendering, notification text in each language after switching. Steps for the tester are in PROJECT_PLAN.
- Native review of the Chinese and Thai text: list for review in [docs/i18n/STRINGS_REVIEW.md](../../i18n/STRINGS_REVIEW.md).
- iOS.
