# W4–7 backend unit/API tests and mobile typecheck

- Date: 2026-12-18
- Commit: `15f7378` (branch `claude/project-thread-w11kld`, stacked on PR 2)
- Environment: cloud dev container, Linux x86_64, Node v22.23.5; Vitest 5.1.2 + Supertest; TypeScript 7.1 (api) / 6.0 (mobile)
- Commands:
  - `cd apps/api && npx tsc --noEmit && npx vitest run --coverage`
  - `cd apps/mobile && npx tsc --noEmit && npx vitest run`
- Raw output: [w4-7-api-unit-coverage.txt](../raw/2026-12-18/w4-7-api-unit-coverage.txt), [w4-7-mobile-typecheck-unit.txt](../raw/2026-12-18/w4-7-mobile-typecheck-unit.txt)

## Result: PASS

| Check | Result |
|---|---|
| API typecheck | clean |
| API tests | **81/81 passed** (11 files) — was 73 before this work |
| API coverage (v8, all of `apps/api/src`) | lines **89.83 %** (530/590), statements 89.13 %, branches 82.29 %, functions 86.45 % |
| Core business modules | `src/domain` 99.13 % lines, `src/services` 99.48 %, `src/routes` 100 % |
| Mobile typecheck | clean |
| Mobile tests | 7/7 passed |

Coverage type and scope: V8 line/statement/branch/function coverage over every file in `apps/api/src`.
`src/repo/supabase.ts` (live Supabase queries, 52 % lines) is exercised by the real-project scripts
(`poc:supabase`, `e2e:inventory`), not by unit tests, and pulls the total down.

## New tests in this change

- `api.barcode.test.ts`: lookup returns `source`; the user's own earlier item with the same barcode
  is found first without calling Open Food Facts, even after it was consumed; another user does not
  see it (ADR-029).
- `shelfLife.test.ts` (rewritten, 9 tests): FoodKeeper table hash and size; product matching
  ("Greek yogurt" → Yogurt 7–14 days; "Chicken thighs" → Chicken parts legs/thighs, freezer 270 days);
  FoodKeeper instructions are returned without invented dates (Milk fridge → use-by; Eggs freezer →
  not recommended; Bananas pantry → until ripe); fallback to the labelled category estimate; honest
  source labels (ADR-030).
- `api.inventory.test.ts`: `/references/shelf-life` with `name` returns the FoodKeeper product,
  `verified:true`; name > 80 chars → 400.

## Failures during development (kept as required)

- First run of the new chicken-thigh test failed: "Chicken thighs" matched *Chicken, whole*
  instead of *Chicken parts, legs or thighs*, because the stop-word "part" was filtered before
  plural stripping ("parts" survived). Fixed in `stems()` (strip plural first, then filter);
  re-run 81/81.
