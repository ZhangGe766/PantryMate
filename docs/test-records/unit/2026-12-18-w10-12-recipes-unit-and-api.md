# W10–12 recipes (F6): unit/API tests, contract, Android export, benchmark dry run

- Date: 2026-12-18
- Commit: `67e785d` (branch `claude/project-thread-29nwwr`, stacked on PR 4)
- Environment: cloud dev container, Linux, Node v22.23.5; API `apps/api` (Vitest 5), mobile `apps/mobile` (Expo SDK 58, Vitest)
- AI: test doubles (`FakeProvider`) and the mock provider only. **No real Gemini call in this record.**

## What changed (audit vs proposal docx F6 / Flow C)

| Gap found | Fix | Test |
|---|---|---|
| Photo entry ignored the user's expiring stock (Flow C step 2) | `includeExpiringInventory` adds Expiring Soon items; App sends it from the confirm screen and shows which were added | `photo entry also uses the expiring inventory…` |
| `usesExpiring` / `fromInventory` taken from the model | Server matches ingredients to inventory (ADR-034) and recomputes them; ungrounded claims become missing items | `grounds ingredients on the server…` |
| Old matcher used substrings (`eggplant` matched `egg`) | Whole-word token matcher `ingredientMatch.ts` | `ingredientMatch.test.ts` (4) |
| Diet check ignored title and steps | Title and steps checked for clear violations; `cheesy` added to dairy words | `rejects a recipe whose steps or title break a constraint` |
| FR-F6-05 "discard or regenerate": only discarded | If every idea is rejected, ask once more with the reasons; second failure → empty result, not an error | 2 tests |
| Items conflicting with the profile were sent to the model | Excluded and listed in `excludedConflicts`; App shows a notice | photo-entry test |
| App request timeout 30 s < possible 2 × 15 s server time | 40 s | typecheck |

## Commands and results

| Command | Result |
|---|---|
| `cd apps/api && npx vitest run` | PASS — 14 files, **104/104** tests (was 89) |
| `cd apps/api && npx vitest run --coverage` | lines **92.0 %** (all files); `recipes.ts` 96.9 %, `recipeScore.ts` 100 % lines |
| `cd apps/mobile && npx tsc --noEmit && npx vitest run` | PASS — typecheck OK, **38/38** |
| `cd apps/mobile && npx expo export --platform android` | PASS (bundle compiles; `cdp.expo.dev` blocked by container proxy, not needed for export) |
| Postman contract (`npm run contract`, local memory + mock AI, as in CI) | PASS — 34 requests / **66/66** assertions |
| `npm run bench:recipes -- --mock` | Pipeline completes for 28/28 scenarios. **Mock provider: not evaluation evidence**; output not kept |

## Not run

- Real Gemini Track 2 benchmark (`npm run bench:recipes`): NOT RUN in this record (runs on the developer PC; separate record).
- Phone check of the recipe screens: NOT RUN.
