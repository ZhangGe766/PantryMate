import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  attemptValid,
  checkScenarios,
  parseRatings,
  ratingsTemplate,
  scoreBenchmark,
  urgentNames,
  usableNames,
  type Scenario,
  type ScenarioRun,
} from '../src/eval/recipeScore.js';
import type { Recipe } from '../src/schemas/index.js';

// Hand-written TEST DOUBLES for the scoring rules (ADR-035); not model output, not evidence.

const scenario = (over: Partial<Scenario> = {}): Scenario => ({
  id: 's01',
  note: 'test',
  profile: { allergies: [], diets: [] },
  entry: 'inventory',
  items: [
    { name: 'Tomatoes', category: 'vegetables', daysLeft: 1 },
    { name: 'Eggs', category: 'eggs', daysLeft: 10 },
    { name: 'Old cream', category: 'dairy', daysLeft: -1 },
  ],
  confirmed: [],
  ...over,
});

const recipe = (over: Partial<Recipe> = {}): Recipe => ({
  id: 'r',
  title: 'Tomato omelette',
  rationale: 'Uses your expiring tomatoes',
  estimatedMinutes: 10,
  servings: 1,
  ingredients: [
    { name: 'tomato', quantity: '1', fromInventory: true },
    { name: 'eggs', quantity: '2', fromInventory: true },
    { name: 'salt', quantity: 'pinch', fromInventory: false },
  ],
  usesInventory: ['Tomatoes', 'Eggs'],
  usesExpiring: ['Tomatoes'],
  missingIngredients: [],
  substitutions: [],
  steps: ['Beat eggs', 'Cook with tomato'],
  inventoryMatches: [],
  needsVerification: false,
  verificationNotes: [],
  source: 'mock',
  ...over,
});

const rawOf = (recipes: object[]) => JSON.stringify({ recipes });

describe('recipe benchmark scoring (ADR-035)', () => {
  it('the committed scenario set follows the proposal design (25–30, 1–3 urgent, 2–8 items)', () => {
    const { scenarios, problems } = checkScenarios(JSON.parse(readFileSync('bench/recipe-scenarios.json', 'utf8')));
    expect(problems).toEqual([]);
    expect(scenarios.length).toBeGreaterThanOrEqual(25);
    expect(scenarios.some((s) => s.entry === 'photo')).toBe(true);
    expect(scenarios.filter((s) => s.profile.allergies.length + s.profile.diets.length > 0).length).toBeGreaterThanOrEqual(15);
  });

  it('rejects scenario sets that break the design', () => {
    const bad = checkScenarios([scenario({ items: [{ name: 'Rice', category: 'grains_pasta', daysLeft: 30 }] })]);
    expect(bad.problems.join(' ')).toMatch(/expected 25–30/);
    expect(bad.problems.join(' ')).toMatch(/0 urgent/);
    expect(checkScenarios([{ id: 'x' }]).problems.length).toBeGreaterThan(0);
  });

  it('usable and urgent ingredients follow the app rules (expired excluded; photo = confirmed + expiring)', () => {
    expect(usableNames(scenario())).toEqual(['Tomatoes', 'Eggs']);
    expect(urgentNames(scenario())).toEqual(['Tomatoes']);
    const photo = scenario({ entry: 'photo', confirmed: ['mint'] });
    expect(usableNames(photo)).toEqual(['Tomatoes', 'mint']);
  });

  it('computes utilisation, compliance, grounding, validity and latency from the saved run', () => {
    const s = scenario();
    const s2 = scenario({ id: 's02', profile: { allergies: ['dairy'], diets: [] } });
    const runs: ScenarioRun[] = [
      { scenario: 's01', ok: true, latencyMs: 4000, recipes: [recipe(), recipe({ title: 'Egg fried rice', ingredients: [{ name: 'eggs', quantity: '2', fromInventory: true }, { name: 'rice', quantity: '1 cup', fromInventory: false }] })] },
      { scenario: 's02', ok: true, latencyMs: 9000, recipes: [recipe({ title: 'Tomato bake', steps: ['Top with cheese'] })] },
    ];
    const raw = [
      { scenario: 's01', attempt: 1, text: rawOf([{ ...recipe(), ingredients: [{ name: 'tomato', quantity: '1', fromInventory: true }, { name: 'bacon', quantity: '2', fromInventory: true }] }, recipe({ title: 'Egg fried rice' })]) },
      { scenario: 's02', attempt: 1, text: 'not json' },
      { scenario: 's02', attempt: 2, text: rawOf([recipe({ title: 'Tomato bake' })]) },
    ];
    const { metrics, pass, recipes } = scoreBenchmark([s, s2], runs, raw);
    expect(metrics.recipes).toBe(3);
    expect(metrics.expiringUtilisation).toBe(66.7); // fried rice uses no urgent item
    expect(metrics.violations).toBe(1); // cheese in steps under a dairy allergy
    expect(pass.compliance).toBe(false);
    // claims: s01#0 tomato ✓ bacon ✗; s01#1 tomato ✓ eggs ✓; s02#0 tomato ✓ eggs ✓ → 5/6
    expect(metrics.grounding).toBe(83.3);
    expect(recipes[0]!.ungrounded).toEqual(['bacon']);
    expect(metrics.jsonValidity).toBe(66.7);
    expect(metrics.meanMs).toBe(6500);
    expect(metrics.usefulness).toBeNull();
    expect(pass.usefulness).toBe(false);
  });

  it('counts failed calls separately and never treats a missing answer as valid', () => {
    const runs: ScenarioRun[] = [{ scenario: 's01', ok: false, error: 'timeout', latencyMs: 15000, recipes: [] }];
    const { metrics } = scoreBenchmark([scenario()], runs, [{ scenario: 's01', attempt: 1, text: null, error: 'timeout' }]);
    expect(scoreBenchmark([scenario()], runs, []).pass.complete).toBe(false);
    expect(metrics).toMatchObject({ callFailures: 1, jsonValidity: null, meanMs: null, scenariosWithRecipe: 0, scenarioUrgentCoverage: 0 });
    expect(attemptValid(null)).toBe(false);
    expect(attemptValid('```json\n{"recipes":[]}\n```')).toBe(true);
  });

  it('merges the human rating sheet: usefulness mean and human-spotted violations', () => {
    const runs: ScenarioRun[] = [{ scenario: 's01', ok: true, latencyMs: 1000, recipes: [recipe(), recipe({ title: 'Salad, "fresh"' })] }];
    const sheet = ratingsTemplate(runs, [scenario()]);
    expect(sheet.startsWith('\uFEFF')).toBe(true);
    expect(sheet.split('\n')[2]).toBe('s01,1,"Salad, ""fresh""",,,,none,Tomatoes,tomato (1); eggs (2); salt (pinch),,,1. Beat eggs 2. Cook with tomato');
    const filled = sheet.replace('s01,0,Tomato omelette,,,', 's01,0,Tomato omelette,5,n,good').replace('s01,1,"Salad, ""fresh""",,,', 's01,1,"Salad, ""fresh""",4,y,"has ham, really"');
    const { ratings, problems } = parseRatings(filled);
    expect(problems).toEqual([]);
    expect(ratings[1]).toMatchObject({ usefulness: 4, violation: true, note: 'has ham, really' });
    const { metrics, pass } = scoreBenchmark([scenario()], runs, [], ratings);
    expect(metrics.usefulness).toBe(4.5);
    expect(pass.usefulness).toBe(true);
    expect(metrics.violations).toBe(1);
    expect(parseRatings('h\ns01,0,x,7,maybe,').problems).toHaveLength(2);
  });
});
