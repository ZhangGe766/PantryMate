# Test Record (index of real runs)

Only real runs are listed. NOT RUN means the check has not been executed yet.

| Date | Commit | Check | Result | Record |
|---|---|---|---|---|
| 2026-12-18 | 594dbbe | Backend unit + API tests, coverage | PASS 55/55; lines 98.25 % | [record](test-records/unit/2026-12-18-api-unit-and-api-tests.md) |
| 2026-12-18 | 594dbbe | Mobile typecheck + reminder planning tests | PASS 5/5 | [record](test-records/unit/2026-12-18-mobile-typecheck-and-unit.md) |
| 2026-12-18 | 594dbbe | Android JS bundle export | PASS (compile only) | [record](test-records/build/2026-12-18-android-bundle-export.md) |
| 2026-12-18 | 594dbbe | Web-preview smoke of main flow (mock AI) | PASS 16/16 after 2 earlier failures, both fixed | [record](test-records/e2e/2026-12-18-web-preview-smoke.md) |
| 2026-12-18 | 594dbbe | PoC-1…5 gate | NOT PASSED: 4 NOT RUN, 1 BLOCKED | [record](test-records/poc/2026-12-18-poc-status.md) |
| 2026-12-18 | 1a52708 + fixes | PoC-1/3/5 on HONOR REA-AN00, Android 15, Expo Go SDK 58 | PASS (3 defects found and fixed); gate still NOT PASSED (PoC-2 BLOCKED, PoC-4 NOT RUN) | [record](test-records/poc/2026-12-18-poc-1-3-5-device.md) |
| 2026-12-18 | 2087d4c + fixes | PoC-4 real Gemini (gemini-3.5-flash-lite, 6 web sample photos, 5 recipe runs) | PASS: 11/11 valid, max 9.1 s, fallback 502 | [record](test-records/poc/2026-12-18-poc-4-gemini.md) |
| — | — | Maestro E2E (5 flows) | NOT RUN | — |
| — | — | Real Gemini recognition / recipe benchmark | NOT RUN | — |
| — | — | Usability study / SUS | NOT RUN | — |
| 2026-12-18 | fa53a18 | Cloud container, Node 22.23.5, local PostgreSQL 16 (simulation) | API 73/73 (cov 89.6 %), mobile 7/7, local RLS cross-account simulation PASS; **PoC-2 real Supabase run NOT RUN** | [record](test-records/poc/2026-12-18-poc-2-code-and-local-precheck.md) |
| 2026-12-18 | 3b06ab5 | PoC-2 real Supabase project (Windows PC, Node 22.16.0) + phone sign-in | PASS: script 29/29; phone steps tester-reported (no screenshots). **PoC gate PASSED** | [record](test-records/poc/2026-12-18-poc-2-supabase-real.md) |
| 2026-12-18 | 15f7378 | W4–7 API unit/API tests + coverage; mobile typecheck/unit | PASS 81/81, lines 89.83 %; mobile 7/7 | [record](test-records/unit/2026-12-18-w4-7-unit-and-api.md) |
| 2026-12-18 | 7845b61 / 15f7378 | W4–7 inventory flow, in-memory backend + **live Open Food Facts** (smoke, not Supabase) | Run 1 FAIL 31/39 (container proxy), run 3 PASS 41/41; OFF found 1/6 Thai barcodes | [record](test-records/api/2026-12-18-w4-7-inventory-flow-memory-live-off.md) |
| 2026-12-18 | 23b9c82 | W4–7 inventory flow on the **real Supabase** project (`npm run e2e:inventory`, Windows PC, Node 22.16.0) + 3 phone checks | Script PASS 41/41. Phone: manual add PASS, storage reference PASS, **scan → rescan FAIL** (first scan misread as another valid UPC-A); fixed by 2-frame confirm (ADR-031); **retest PASS** (tester-reported, barcode verified in database) | [record](test-records/api/2026-12-18-w4-7-inventory-flow-real-supabase.md) |
| — | — | Phone: manual add → expiry dashboard, barcode → confirm, FoodKeeper suggestion | NOT RUN | — |
| 2026-12-18 | 0eeb59e | W8–10 mobile scheduler tests (fakes), API tests + coverage, Android export | PASS: mobile 32/32, API 82/82 (lines 89.83 %), bundle compiles | [record](test-records/unit/2026-12-18-w8-10-unit-and-api.md) |
| — | 0eeb59e | W8–10 `e2e:recognition` (real Gemini + Supabase), phone camera→confirm, phone reminders | NOT RUN (steps prepared) | [steps](test-records/notifications/2026-12-18-w8-10-phone-and-real-ai-plan.md) |
| 2026-12-18 | 3e0b4c2 | W8–10 round 2: mobile 38/38, API 87/87 (lines 90.66 %), Postman contract on local memory + mock AI | PASS: newman 34 requests / 66 assertions (first attempt failed on a collection URL defect, fixed); real backend NOT RUN | [record](test-records/unit/2026-12-18-w8-10-round2-proposal-alignment.md) |
| 2026-12-18 | 0eeb59e script | W8–10 `e2e:recognition`, real Gemini + Supabase, 3 runs (Windows PC, Node 22.16.0) | FAIL 12/13, 12/13, 10/13: 4/18 Gemini calls timed out or 503; usable mean 5.6 s / p95 9.3 s; script defect fixed `7721f81`; orphan-photo defect fixed `450c9bb` (re-run NOT RUN) | [record](test-records/api/2026-12-18-w8-10-recognition-real.md) |
| 2026-12-18 | ee2036b | W8–10 `e2e:recognition` run 4 after orphan-photo fix (Windows PC, real Gemini + Supabase) | FAIL 13/14: orphan-photo fix verified (no-orphan-photos PASS); 1/6 Gemini 503; usable mean 5.8 s / p95 8.7 s | [record](test-records/api/2026-12-18-w8-10-recognition-real.md) |
| 2026-12-18 | d68358d | W8–10 phone B1–B4 (HONOR REA-AN00, Android 15, Expo Go SDK 58; real Gemini + Supabase) | PASS B1–B4 (tester-reported + server AI log: 4 recognitions 2.9–7.2 s, all strict-valid); B5, B6, C1–C8 NOT RUN | [record](test-records/notifications/2026-12-18-w8-10-phone-results.md) |
| 2026-12-18 | 874274d | UI in English / 简体中文 / ไทย (ADR-034): typecheck, mobile unit, Android export, web-preview language smoke (mock AI) | PASS: mobile 45/45, bundle compiles, web smoke 36/36 after 2 script-only failures; phone check and native text review NOT RUN | [record](test-records/unit/2026-12-18-i18n-three-languages.md) |
| 2026-12-18 | 67e785d | W10–12 recipes: API unit/API + coverage, mobile, Postman (local memory + mock AI), Android export | PASS: API 104/104 (lines 92 %), mobile 38/38, newman 66/66, bundle compiles | [record](test-records/unit/2026-12-18-w10-12-recipes-unit-and-api.md) |
| 2026-12-18 | 201bff9 | Track 2 recipe benchmark run 1, real Gemini, 28 scenarios (Windows PC, Node 22.16.0) | **FAIL / incomplete**: 15/28 answered (28/44 calls Gemini 503); p95 17.8 s; 7 false-positive guardrail removals (defect, fixed); subset utilisation/compliance/grounding/validity 100 % | [record](test-records/ai-benchmark/2026-12-18-recipes-run1.md) |
| 2026-12-18 | 447ff20 | Track 2 recipe benchmark run 2, real Gemini, 28 scenarios (Windows PC, Node 22.16.0) | **FAIL / incomplete**: 7/28 answered (30 calls 503, 8 timeouts); answered subset 100 % on utilisation/compliance/grounding/validity; mean 10.2 s / p95 12.9 s | [record](test-records/ai-benchmark/2026-12-18-recipes-run2.md) |
| 2026-12-18 | not recorded | Track 2 run 2b (found on the PC, real Gemini, 28 scenarios) | **FAIL**: 15/28 answered (503 + timeouts), p95 13.2 s | [record](test-records/ai-benchmark/2026-12-19-recipes-run3.md#extra-run-found-on-the-pc-run-2b) |
| 2026-12-19 | 52c66ac | Track 2 recipe benchmark run 3, real Gemini, 28 scenarios (Windows PC, Node 22.16.0) | Automatic metrics **PASS**: 28/28 answered, utilisation 100 %, 0 violations (automatic), grounding 100 %, JSON 100 %, mean 2.6 s / p95 3.2 s; **practicality and human violation check NOT RUN** | [record](test-records/ai-benchmark/2026-12-19-recipes-run3.md) |
