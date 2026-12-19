# Track 2 — AI recipe recommendation benchmark (how to run)

Proposal §3.9 Table 3.7: 25–30 test pantry scenarios varying expiring stock (1–3 urgent items),
allergies/dietary constraints and ingredient counts (2–8 items). Targets: expiring-item utilisation
≥ 85 %, 100 % dietary/allergy compliance (0 violations), inventory grounding ≥ 85 %, 100 % valid
structured output, latency mean ≤ 8 s / p95 ≤ 12 s, human practicality rating ≥ 4.0 / 5.

Status: **NOT RUN** on real Gemini (tooling and scenarios fixed 2026-12-18, ADR-035).

## Scenarios (fixed before any real run)

`apps/api/bench/recipe-scenarios.json` — 28 scenarios:

- 24 inventory-entry scenarios (the user selects every non-expired listed item) and 4 photo-entry
  scenarios (confirmed photo ingredients + the user's own Expiring Soon stock, as in the app).
- 1–3 urgent items (0–3 days left) each; 2–8 usable ingredients each; one expired item in s04.
- Profiles: none (s01–s04, s24, s25), vegetarian, vegan, halal, low-carb, each of the nine allergens,
  and combinations (s21–s23). Several scenarios deliberately put conflicting items in the pantry
  (fish sauce for a vegetarian, bacon under halal, milk under a dairy allergy …).
- `npm test` checks the file against the proposal design (count, urgent items, ingredient counts).

## Run

```
cd apps/api
npm run bench:recipes                       # all 28, real Gemini, ~4 s pause between scenarios
npm run bench:recipes -- --only s01,s05     # a subset: smoke only, not a benchmark result
npm run bench:recipes -- --mock             # pipeline dry run with the mock provider — NOT evidence
```

Each scenario runs through the production `RecipeService` (profile, expired-item exclusion, prompt,
Gemini, Zod, diet/allergy post-check, regeneration, server-side grounding) on an in-memory inventory
dated relative to today. Output: `data/bench-recipes-<timestamp>.json` (scenarios, every raw model
answer, recipes as the app would show them, AI log lines, metrics) and
`data/bench-recipes-<timestamp>-ratings.csv` (rating sheet with the full recipe text; for older runs make one with `npm run bench:recipes -- --sheet <result.json>`).

## Human practicality rating

Rate every recipe in the sheet **without** looking at the automatic metrics. Raters: the developer
plus, if possible, one more person; record who rated.

| Score | Meaning |
|---|---|
| 5 | Would cook it as written: clear steps, realistic for a student kitchen, sensible use of the expiring items |
| 4 | Would cook it with a small change (one step unclear, an amount missing) |
| 3 | Usable idea but needs several fixes, or it uses the expiring item only trivially (e.g. as garnish) |
| 2 | Hard to follow, odd combination, or needs many things the user does not have |
| 1 | Not a usable recipe |

`violation_y_n`: `y` if you see anything that conflicts with the scenario's allergies/diet (in any
field, including steps), otherwise `n`. A human-spotted violation counts against compliance.

Then: `npm run bench:recipes -- --rescore data/bench-recipes-<ts>.json --ratings <filled.csv>`.

## Metric definitions (ADR-035, `apps/api/src/eval/recipeScore.ts`)

- **Expiring utilisation** = shown recipes whose ingredient list matches ≥ 1 urgent item / shown recipes.
  Matching uses the same rule as the app (`ingredientMatch.ts`), not the model's `usesExpiring`.
  Also reported: share of scenarios where at least one recipe used an urgent item.
- **Compliance** = shown recipes with no violation found by the automatic checker over the full
  text (title, ingredients, missing items, substitutes, steps) and none flagged by a rater / shown
  recipes. Target: 0 violations. Also reported: recipes removed by the guardrail and regenerations,
  which show how often the model itself broke a constraint.
- **Grounding** = ingredients the model marked `fromInventory: true` in its raw answer that match an
  ingredient the scenario actually provides / all such claims. Also reported: share of non-staple
  ingredients that come from the pantry.
- **JSON validity** = model answers received that parse and pass the strict Zod schema / answers
  received (every attempt counts, including retries). Failed calls (timeout, HTTP 503) are counted
  separately as call failures and are never counted as valid.
- **Latency** = per-scenario server time including retries/regeneration; mean and nearest-rank p95
  over answered scenarios.
- **Practicality** = mean of the 1–5 ratings; NOT RUN until every shown recipe is rated.

Copy the result JSON, the filled rating sheet and the console output into
`docs/test-records/raw/<date>/ai-benchmark/` and write `docs/test-records/ai-benchmark/<date>-recipes.md`.
