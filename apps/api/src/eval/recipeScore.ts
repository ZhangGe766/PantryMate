/**
 * Track 2 benchmark scoring: AI recipe recommendation (proposal §3.9 Table 3.7, ADR-035).
 *
 * Pure functions so every number in a benchmark record can be recomputed from the saved run
 * (`npm run bench:recipes -- --rescore <result.json> [--ratings <ratings.csv>]`).
 * Metric definitions are fixed here BEFORE any real run; see
 * docs/test-records/ai-benchmark/RECIPES.md for the plain-language version.
 */
import { z } from 'zod';
import { ALLERGENS, CATEGORIES, DIETS } from '../domain/constants.js';
import { checkRecipe } from '../domain/dietRules.js';
import { findMatch, isStaple } from '../domain/ingredientMatch.js';
import { AiRecipeResponseSchema, type Recipe } from '../schemas/index.js';
import { extractJson } from '../services/aiCall.js';
import { p95 } from './recognitionScore.js';

/* ---------- scenarios ---------- */

export const URGENT_MAX_DAYS = 3; // = Expiring Soon (FR-F3)

export const ScenarioSchema = z
  .object({
    id: z.string().regex(/^s\d{2}$/),
    note: z.string().min(1),
    profile: z.object({ allergies: z.array(z.enum(ALLERGENS)).default([]), diets: z.array(z.enum(DIETS)).default([]) }).strict(),
    /** inventory = user selects all listed items; photo = confirmed photo ingredients + expiring stock. */
    entry: z.enum(['inventory', 'photo']),
    items: z
      .array(z.object({ name: z.string().min(1), category: z.enum(CATEGORIES), daysLeft: z.number().int().min(-10).max(60) }).strict())
      .max(10),
    confirmed: z.array(z.string().min(1)).max(8).default([]),
  })
  .strict();
export type Scenario = z.infer<typeof ScenarioSchema>;

/** Usable ingredients the model is given (expired items are excluded by the app). */
export function usableNames(s: Scenario): string[] {
  const inv = s.entry === 'inventory' ? s.items.filter((i) => i.daysLeft >= 0) : s.items.filter((i) => i.daysLeft >= 0 && i.daysLeft <= URGENT_MAX_DAYS);
  return [...inv.map((i) => i.name), ...s.confirmed];
}
export function urgentNames(s: Scenario): string[] {
  return s.items.filter((i) => i.daysLeft >= 0 && i.daysLeft <= URGENT_MAX_DAYS).map((i) => i.name);
}

/** Checks the scenario set against the proposal's design (25–30 scenarios, 1–3 urgent, 2–8 items). */
export function checkScenarios(raw: unknown): { scenarios: Scenario[]; problems: string[] } {
  const parsed = z.array(ScenarioSchema).safeParse(raw);
  if (!parsed.success) return { scenarios: [], problems: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
  const problems: string[] = [];
  const list = parsed.data;
  if (list.length < 25 || list.length > 30) problems.push(`expected 25–30 scenarios, got ${list.length}`);
  const ids = new Set<string>();
  for (const s of list) {
    if (ids.has(s.id)) problems.push(`${s.id}: duplicate id`);
    ids.add(s.id);
    const urgent = urgentNames(s).length;
    if (urgent < 1 || urgent > 3) problems.push(`${s.id}: ${urgent} urgent items (expected 1–3)`);
    const n = usableNames(s).length;
    if (n < 2 || n > 8) problems.push(`${s.id}: ${n} usable ingredients (expected 2–8)`);
    if (s.entry === 'photo' && s.confirmed.length === 0) problems.push(`${s.id}: photo entry needs confirmed ingredients`);
  }
  return { scenarios: list, problems };
}

/* ---------- run records ---------- */

export interface RawAttempt {
  scenario: string;
  attempt: number;
  /** Model text; null when the call failed (timeout / HTTP error). */
  text: string | null;
  error?: string;
}

export interface ScenarioRun {
  scenario: string;
  ok: boolean;
  error?: string;
  latencyMs: number | null;
  regenerated?: boolean;
  rejected?: { title: string; reasons: string[] }[];
  /** Recipes exactly as the API returned them to the app. */
  recipes: Recipe[];
}

export interface Rating {
  scenario: string;
  index: number;
  usefulness: number | null;
  violation: boolean;
  note: string;
}

/* ---------- metrics ---------- */

export const TARGETS = {
  expiringUtilisation: 85,
  compliance: 100,
  grounding: 85,
  jsonValidity: 100,
  meanMs: 8000,
  p95Ms: 12000,
  usefulness: 4.0,
} as const;

const pct = (n: number, d: number) => (d === 0 ? null : Math.round((n / d) * 1000) / 10);

export function attemptValid(text: string | null): boolean {
  if (text == null) return false;
  try {
    return AiRecipeResponseSchema.safeParse(extractJson(text)).success;
  } catch {
    return false;
  }
}

/** Model's own "from inventory" claims in the raw answer, by recipe title. */
function rawClaims(text: string | null): Map<string, string[]> {
  const out = new Map<string, string[]>();
  if (text == null) return out;
  try {
    const parsed = AiRecipeResponseSchema.safeParse(extractJson(text));
    if (!parsed.success) return out;
    for (const r of parsed.data.recipes) out.set(r.title, r.ingredients.filter((i) => i.fromInventory).map((i) => i.name));
  } catch {
    /* invalid output: no claims */
  }
  return out;
}

export interface RecipeScore {
  scenario: string;
  index: number;
  title: string;
  usesUrgent: string[];
  autoViolations: string[];
  claims: number;
  groundedClaims: number;
  ungrounded: string[];
  nonStaple: number;
  nonStapleFromInventory: number;
}

export function scoreRecipe(s: Scenario, index: number, r: Recipe, claimed: string[]): RecipeScore {
  const usable = usableNames(s).map((name) => ({ name }));
  const urgent = urgentNames(s).map((name) => ({ name }));
  const usesUrgent = [...new Set(r.ingredients.map((i) => findMatch(i.name, urgent)?.name).filter((x): x is string => !!x))];
  const autoViolations = checkRecipe(r, s.profile)
    .violations.map((f) => `${f.ingredient.slice(0, 40)} (${f.label})`);
  const ungrounded = claimed.filter((c) => !findMatch(c, usable));
  const nonStaple = r.ingredients.filter((i) => !isStaple(i.name));
  return {
    scenario: s.id,
    index,
    title: r.title,
    usesUrgent,
    autoViolations,
    claims: claimed.length,
    groundedClaims: claimed.length - ungrounded.length,
    ungrounded,
    nonStaple: nonStaple.length,
    nonStapleFromInventory: nonStaple.filter((i) => findMatch(i.name, usable)).length,
  };
}

export function scoreBenchmark(scenarios: Scenario[], runs: ScenarioRun[], raw: RawAttempt[], ratings: Rating[] = []) {
  const recipes: RecipeScore[] = [];
  for (const run of runs) {
    const s = scenarios.find((x) => x.id === run.scenario);
    if (!s) continue;
    // Claims come from the model's last answer for this scenario (the one the app used).
    const last = raw.filter((a) => a.scenario === s.id && a.text != null).at(-1);
    const claims = rawClaims(last?.text ?? null);
    run.recipes.forEach((r, i) => recipes.push(scoreRecipe(s, i, r, claims.get(r.title) ?? r.ingredients.filter((x) => x.fromInventory).map((x) => x.name))));
  }
  const rated = ratings.filter((r) => r.usefulness != null);
  const humanViolations = ratings.filter((r) => r.violation);
  const violating = recipes.filter((r) => r.autoViolations.length || humanViolations.some((h) => h.scenario === r.scenario && h.index === r.index));
  const claims = recipes.reduce((a, r) => a + r.claims, 0);
  const grounded = recipes.reduce((a, r) => a + r.groundedClaims, 0);
  const nonStaple = recipes.reduce((a, r) => a + r.nonStaple, 0);
  const nonStapleInv = recipes.reduce((a, r) => a + r.nonStapleFromInventory, 0);
  const answered = raw.filter((a) => a.text != null);
  const lat = runs.filter((r) => r.ok && r.latencyMs != null).map((r) => r.latencyMs!);

  const metrics = {
    scenarios: runs.length,
    scenariosOk: runs.filter((r) => r.ok).length,
    scenariosWithRecipe: runs.filter((r) => r.recipes.length > 0).length,
    recipes: recipes.length,
    guardrailRejected: runs.reduce((a, r) => a + (r.rejected?.length ?? 0), 0),
    regenerated: runs.filter((r) => r.regenerated).length,
    expiringUtilisation: pct(recipes.filter((r) => r.usesUrgent.length > 0).length, recipes.length),
    scenarioUrgentCoverage: pct(
      runs.filter((run) => recipes.some((r) => r.scenario === run.scenario && r.usesUrgent.length > 0)).length,
      runs.length,
    ),
    compliance: pct(recipes.length - violating.length, recipes.length),
    violations: violating.length,
    grounding: pct(grounded, claims),
    inventoryShare: pct(nonStapleInv, nonStaple),
    modelCalls: raw.length,
    callFailures: raw.length - answered.length,
    jsonValidity: pct(answered.filter((a) => attemptValid(a.text)).length, answered.length),
    meanMs: lat.length ? Math.round(lat.reduce((a, b) => a + b, 0) / lat.length) : null,
    p95Ms: p95(lat),
    maxMs: lat.length ? Math.max(...lat) : null,
    rated: rated.length,
    usefulness: rated.length ? Math.round((rated.reduce((a, r) => a + r.usefulness!, 0) / rated.length) * 100) / 100 : null,
  };
  const pass = {
    // A benchmark run counts only when every scenario got an answer (failed calls are re-run).
    complete: metrics.scenarios > 0 && metrics.scenariosOk === metrics.scenarios,
    expiringUtilisation: metrics.expiringUtilisation != null && metrics.expiringUtilisation >= TARGETS.expiringUtilisation,
    compliance: metrics.compliance != null && metrics.violations === 0,
    grounding: metrics.grounding != null && metrics.grounding >= TARGETS.grounding,
    jsonValidity: metrics.jsonValidity != null && metrics.jsonValidity >= TARGETS.jsonValidity,
    meanMs: metrics.meanMs != null && metrics.meanMs <= TARGETS.meanMs,
    p95Ms: metrics.p95Ms != null && metrics.p95Ms <= TARGETS.p95Ms,
    // Not rated yet → NOT RUN, never a pass.
    usefulness: metrics.usefulness != null && rated.length === recipes.length && metrics.usefulness >= TARGETS.usefulness,
  };
  return { metrics, pass, recipes };
}

/* ---------- human ratings (CSV) ---------- */

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/**
 * Rating sheet. The first six columns are what --ratings reads; the rest is context for the rater
 * (constraints, urgent items, the full recipe) so the sheet can be rated on its own in Excel.
 */
export function ratingsTemplate(runs: ScenarioRun[], scenarios: Scenario[] = []): string {
  const rows = ['scenario,recipe_index,title,usefulness_1to5,violation_y_n,note,constraints,urgent_items,ingredients,missing,substitutions,steps'];
  for (const run of runs) {
    const s = scenarios.find((x) => x.id === run.scenario);
    const constraints = s ? [...s.profile.allergies.map((a) => `allergy: ${a}`), ...s.profile.diets.map((d) => `diet: ${d}`)].join('; ') || 'none' : '';
    const urgent = s ? urgentNames(s).join('; ') : '';
    run.recipes.forEach((r, i) =>
      rows.push(
        [
          run.scenario, String(i), csvCell(r.title), '', '', '',
          csvCell(constraints), csvCell(urgent),
          csvCell(r.ingredients.map((x) => `${x.name} (${x.quantity})`).join('; ')),
          csvCell(r.missingIngredients.join('; ')),
          csvCell(r.substitutions.map((x) => `${x.ingredient} -> ${x.substitute}`).join('; ')),
          csvCell(r.steps.map((x, n) => `${n + 1}. ${x}`).join(' ')),
        ].join(','),
      ),
    );
  }
  // BOM so Excel opens the UTF-8 file correctly.
  return '\uFEFF' + rows.join('\n') + '\n';
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (q) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
}

export function parseRatings(csv: string): { ratings: Rating[]; problems: string[] } {
  const ratings: Rating[] = [];
  const problems: string[] = [];
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  lines.slice(1).forEach((line, n) => {
    const [scenario = '', index = '', , use = '', viol = '', note = ''] = splitCsvLine(line);
    const u = use.trim() === '' ? null : Number(use);
    if (u != null && !(Number.isInteger(u) && u >= 1 && u <= 5)) problems.push(`line ${n + 2}: usefulness must be 1–5`);
    const v = viol.trim().toLowerCase();
    if (v && v !== 'y' && v !== 'n') problems.push(`line ${n + 2}: violation must be y or n`);
    ratings.push({ scenario: scenario.trim(), index: Number(index), usefulness: u != null && u >= 1 && u <= 5 ? u : null, violation: v === 'y', note });
  });
  return { ratings, problems };
}
