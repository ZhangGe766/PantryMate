# Backend unit + API tests with coverage

- Date: 2026-12-18
- Commit: 594dbbe
- Environment: Cloud dev container (Linux x86_64), Node v22.23.5, npm 10.9.9; no physical phone; Vitest 5.1.2, Supertest 7.3.2, @vitest/coverage-v8, TypeScript 7.1.2
- Related: FR-F1-03/05, FR-F2-01..07, FR-F3-01..04, FR-F5-02/04/05/08, FR-F6-02..07, NFR-03/06/09/10
- Command: `cd apps/api && npx tsc --noEmit && npx vitest run --coverage --reporter=verbose`
- Raw output: [raw/2026-12-18/api-vitest-coverage.txt](../raw/2026-12-18/api-vitest-coverage.txt), [raw/2026-12-18/api-typecheck.txt](../raw/2026-12-18/api-typecheck.txt)

## Result: PASS

| Item | Value |
|---|---|
| Test files | 8 passed (8) |
| Tests | 55 passed (55) |
| Typecheck | OK |
| Coverage (v8), scope `apps/api/src/**` excluding `server.ts` (process bootstrap) and `ai/geminiProvider.ts` (network adapter, verified by PoC-4 instead) | Statements 97.51 % · Branches 89.91 % · Functions 97.22 % · Lines 98.25 % |

Includes negative contract checks: 401 (missing/invalid/wrong-scheme token), 400 (Zod validation, malformed JSON, invalid barcode check digit), 404, 409, 413/415 upload errors, 429 rate limit, 502/504 AI and lookup fallbacks.

## Limits of this evidence
- AI responses and Open Food Facts responses in these tests are **test doubles**. They verify parsing, validation and fallback logic only; they are not AI accuracy or latency evidence.
- Auth uses the development verifier (`dev.<userId>` tokens). Real Supabase JWT verification is out of this scope (security owner). *Update 2026-12-18: now implemented in-house; see ../poc/2026-12-18-poc-2-code-and-local-precheck.md.*
- Postman contract suite: NOT RUN (not built yet).

## Bug found and fixed during this session (before this commit)
- PUT /profile and PATCH /items reused create-schemas with `.default()` values, so a partial update silently reset omitted fields (e.g. saving allergies reset the time zone). Found by the web-preview smoke run, fixed with separate no-default update schemas; regression assertions added in `test/api.inventory.test.ts`.
