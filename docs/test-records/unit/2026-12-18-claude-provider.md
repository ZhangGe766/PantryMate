# Switchable AI provider, Claude as alternate (ADR-036): automated checks

- Date: 2026-12-18
- Commit: see the commit that adds this file on branch `claude/project-thread-q3ha1c` (stacked on PR 5 `claude/project-thread-29nwwr` at 52c66ac)
- Environment: cloud dev container (Linux x86_64), Node v22.23.5, `@anthropic-ai/sdk` 1.22.0, Vitest 5.1.2, TypeScript (project version); no API key in the container, no phone
- Related: SDD ADR-036, SRS §2.3 / NFR-01 (0.6)

## 1. API type check — PASS
`cd apps/api && npx tsc --noEmit -p .` → no output, exit 0 (src, test and scripts).

## 2. API tests — PASS 117/117 (was 107; +10 in `test/claudeProvider.test.ts`)
`cd apps/api && npx vitest run --coverage` → `Test Files 15 passed (15) · Tests 117 passed (117)`; all files 92.79 % lines; `claudeProvider.ts` 100 % lines, `factory.ts` 100 % lines.

The Claude tests run the real `@anthropic-ai/sdk` request and error code against HTTP answers served by a fake `fetch` (test doubles, not Claude output):
- request body: model, image as base64 JPEG + prompt, `output_config.format` json_schema, `effort: low`, no `temperature`; only `text` blocks are returned (a leading `thinking` block is skipped); token usage counted
- `CLAUDE_EFFORT=default` sends no effort (a first run of this test found a real defect: passing `undefined` fell back to the constructor default `low`; fixed before commit)
- `stop_reason: refusal` → error, never partial output
- our own timeout surfaces as `TimeoutError`, so the shared pipeline returns 504 `AI_TIMEOUT` exactly as for Gemini
- the SDK's 529 overloaded error is recognised by `isOverload`; through `RecognitionService` a 529 followed by a valid answer gives a Zod-validated result after 2 attempts, logged with `provider: claude`
- config: `AI_PROVIDER=claude` needs `ANTHROPIC_API_KEY`; defaults `claude-haiku-5-5` / `low`; invalid effort rejected
- benchmark flags: Gemini stays the default, `--provider claude --model claude-sonnet-5-5` picks Claude/Sonnet, unknown provider rejected

## 3. Mobile — PASS
`cd apps/mobile && npx tsc --noEmit` → exit 0; `npx vitest run` → 45/45. Change: `source` type accepts `claude`; demo-data banner text says "AI key" instead of "Gemini key" (en/zh/th).

## 4. Scripts (mock only, no paid calls)
- `npx tsx scripts/smoke-ai.ts --provider mock` → recipe pipeline ran, 1 recipe, strict JSON valid.
- `npx tsx scripts/bench-recipes.ts --mock --only s01,s02 --pause-ms 0` → 2/2 scenarios, prints the expected call count; output files deleted (mock is not evidence).
- `bench-recognition.ts --provider claude` with no photo folder → usage message, exit 2.

## Not covered (NOT RUN)
- Any real Claude call: no `ANTHROPIC_API_KEY` in this container (the key lives only in `apps/api/.env` on the user's PC). First step there: `npm run smoke:ai -- --provider claude` (1 call).
- Gemini-vs-Claude benchmark runs (Track 1 and Track 2) — need the key and the user's go-ahead on cost.
