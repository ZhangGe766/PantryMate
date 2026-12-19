/**
 * Track 2 benchmark: AI recipe recommendation (proposal §3.9 Table 3.7, ADR-035).
 *
 *   cd apps/api
 *   npm run bench:recipes                                   # real Gemini (GEMINI_API_KEY in .env)
 *   npm run bench:recipes -- --provider claude              # real Claude (ANTHROPIC_API_KEY, CLAUDE_MODEL, CLAUDE_EFFORT in .env; ADR-036)
 *   npm run bench:recipes -- --provider claude --model claude-sonnet-5-5
 *   npm run bench:recipes -- --only s01,s02                 # a subset (not a benchmark result)
 *   npm run bench:recipes -- --mock                         # dry run of the pipeline, NOT evidence
 *   npm run bench:recipes -- --rescore <result.json> [--ratings <ratings.csv>]
 *   npm run bench:recipes -- --sheet <result.json>          # rating sheet with the full recipe text
 *
 * Every scenario (bench/recipe-scenarios.json) goes through the production RecipeService
 * (profile constraints, expired-item exclusion, prompt, Gemini or Claude, Zod, diet/allergy post-check,
 * server-side grounding) with an in-memory inventory dated relative to today.
 * Saved to data/bench-recipes-<timestamp>.json: scenarios, every raw model answer, the recipes the
 * app would show, AI log lines and the computed metrics. A ratings CSV template is written next to
 * it for the human usefulness rating (rubric: docs/test-records/ai-benchmark/RECIPES.md).
 */
import 'dotenv/config';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { providerFromArgs } from '../src/ai/factory.js';
import { MockProvider } from '../src/ai/mockProvider.js';
import type { AiProvider } from '../src/ai/provider.js';
import { addDays, localDate } from '../src/domain/urgency.js';
import {
  checkScenarios,
  parseRatings,
  ratingsTemplate,
  scoreBenchmark,
  TARGETS,
  type RawAttempt,
  type Scenario,
  type ScenarioRun,
} from '../src/eval/recipeScore.js';
import type { AiLogEntry } from '../src/lib/aiLog.js';
import { MemoryRepository } from '../src/repo/memory.js';
import { InventoryService, ProfileService } from '../src/services/inventory.js';
import { RecipeService } from '../src/services/recipes.js';

const SCENARIO_FILE = 'bench/recipe-scenarios.json';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function printSummary(r: ReturnType<typeof scoreBenchmark>, mock: boolean) {
  const m = r.metrics;
  if (mock) console.log('\n*** MOCK PROVIDER — pipeline check only, NOT evaluation evidence ***');
  const row = (k: string, v: unknown, target: string, pass: boolean | 'n/a') =>
    console.log(`  ${k.padEnd(24)} ${String(v ?? '-').padEnd(8)} target ${target.padEnd(9)} ${pass === 'n/a' ? '' : pass ? 'PASS' : 'FAIL'}`);
  console.log(`\nScenarios ${m.scenarios} (answered ${m.scenariosOk}, with ≥1 recipe ${m.scenariosWithRecipe}), recipes shown ${m.recipes}, removed by guardrail ${m.guardrailRejected}, regenerated ${m.regenerated}`);
  row('Scenarios answered', `${m.scenariosOk}/${m.scenarios}`, 'all', r.pass.complete);
  row('Expiring utilisation %', m.expiringUtilisation, `>= ${TARGETS.expiringUtilisation}`, r.pass.expiringUtilisation);
  row('Compliance %', m.compliance, '100', r.pass.compliance);
  row('Grounding %', m.grounding, `>= ${TARGETS.grounding}`, r.pass.grounding);
  row('JSON validity %', m.jsonValidity, '100', r.pass.jsonValidity);
  row('Latency mean ms', m.meanMs, `<= ${TARGETS.meanMs}`, r.pass.meanMs);
  row('Latency p95 ms', m.p95Ms, `<= ${TARGETS.p95Ms}`, r.pass.p95Ms);
  row('Usefulness (1–5)', m.usefulness ?? 'NOT RUN', `>= ${TARGETS.usefulness}`, m.rated ? r.pass.usefulness : 'n/a');
  console.log(`  (violations ${m.violations}; scenarios using an urgent item ${m.scenarioUrgentCoverage} %; inventory share of non-staple ingredients ${m.inventoryShare} %; model calls ${m.modelCalls}, failed ${m.callFailures}; max ${m.maxMs} ms; rated ${m.rated}/${m.recipes})`);
  for (const x of r.recipes) {
    const flags = [
      x.usesUrgent.length ? '' : 'NO-URGENT',
      x.autoViolations.length ? `VIOLATION ${x.autoViolations.join('; ')}` : '',
      x.ungrounded.length ? `ungrounded [${x.ungrounded.join(', ')}]` : '',
    ].filter(Boolean);
    if (flags.length) console.log(`  ${x.scenario}#${x.index} ${x.title}: ${flags.join(' · ')}`);
  }
}

function sheet(file: string) {
  const saved = JSON.parse(readFileSync(file, 'utf8')) as { scenarios: Scenario[]; runs: ScenarioRun[] };
  const out = file.replace(/\.json$/, '-rating-sheet.csv');
  writeFileSync(out, ratingsTemplate(saved.runs, saved.scenarios));
  console.log(`Wrote ${out}`);
}

function rescore(file: string, ratingsFile?: string) {
  const saved = JSON.parse(readFileSync(file, 'utf8')) as { scenarios: Scenario[]; runs: ScenarioRun[]; raw: RawAttempt[]; provider: string };
  let ratings = undefined;
  if (ratingsFile) {
    const parsed = parseRatings(readFileSync(ratingsFile, 'utf8'));
    if (parsed.problems.length) throw new Error(`ratings problems:\n  ${parsed.problems.join('\n  ')}`);
    ratings = parsed.ratings;
  }
  const r = scoreBenchmark(saved.scenarios, saved.runs, saved.raw, ratings);
  console.log(`Rescored ${file}${ratingsFile ? ` with ${ratingsFile}` : ''}`);
  printSummary(r, saved.provider === 'mock');
}

async function run() {
  const mock = process.argv.includes('--mock');
  const { scenarios: all, problems } = checkScenarios(JSON.parse(readFileSync(SCENARIO_FILE, 'utf8')));
  if (problems.length) throw new Error(`${SCENARIO_FILE} problems:\n  ${problems.join('\n  ')}`);
  const only = arg('--only')?.split(',');
  const scenarios = only ? all.filter((s) => only.includes(s.id)) : all;
  const pauseMs = Number(arg('--pause-ms') ?? (mock ? 0 : 4000));
  const timeoutMs = Number(process.env.AI_TIMEOUT_MS || 15_000);

  const base: AiProvider = mock ? new MockProvider() : providerFromArgs(process.argv.slice(2));
  const raw: RawAttempt[] = [];
  let current = '';
  let attempt = 0;
  const recording: AiProvider = {
    name: base.name,
    model: base.model,
    recognize: (...a) => base.recognize(...a),
    generate: async (...a) => {
      const n = ++attempt;
      try {
        const text = await base.generate(...a);
        raw.push({ scenario: current, attempt: n, text });
        return text;
      } catch (e) {
        raw.push({ scenario: current, attempt: n, text: null, error: String((e as Error).message).slice(0, 300) });
        throw e;
      }
    },
  };

  const startedAt = new Date().toISOString();
  console.log(`Track 2 recipe benchmark: ${scenarios.length} scenario(s), provider ${base.name}/${base.model}, timeout ${timeoutMs} ms, ${startedAt}`);
  // Each scenario is 1 request, up to 2 attempts, and a second request when the rule check removes recipes.
  console.log(`Expected model calls: ${scenarios.length}–${scenarios.length * 4} (usually close to ${scenarios.length})`);
  const logs: AiLogEntry[] = [];
  const runs: ScenarioRun[] = [];
  for (const [n, s] of scenarios.entries()) {
    if (n > 0 && pauseMs) await new Promise((r) => setTimeout(r, pauseMs));
    current = s.id;
    attempt = 0;
    const repo = new MemoryRepository();
    const profiles = new ProfileService(repo);
    const inventory = new InventoryService(repo, profiles);
    const service = new RecipeService(recording, async (e) => void logs.push(e), timeoutMs, inventory, profiles);
    const user = `bench-${s.id}`;
    await profiles.update(user, { allergies: s.profile.allergies, diets: s.profile.diets });
    const { today } = await inventory.todayFor(user);
    const ids: string[] = [];
    for (const it of s.items) {
      const created = await inventory.create(user, {
        name: it.name, category: it.category, quantity: 1, unit: 'pcs', zone: 'fridge', expiryDate: addDays(today, it.daysLeft), expirySource: 'manual',
      });
      ids.push(created.id);
    }
    const t0 = performance.now();
    try {
      const res = await service.generate(user, {
        itemIds: s.entry === 'inventory' ? ids.filter((_id, i) => s.items[i]!.daysLeft >= 0) : [],
        confirmedIngredients: s.confirmed.map((name) => ({ name })),
        includeExpiringInventory: s.entry === 'photo',
        count: 3,
      });
      runs.push({ scenario: s.id, ok: true, latencyMs: res.latencyMs, regenerated: res.regenerated, rejected: res.rejected, recipes: res.recipes });
      console.log(`  ${s.id}: ${res.latencyMs} ms, ${res.recipes.length} recipe(s)${res.rejectedCount ? `, ${res.rejectedCount} removed` : ''}${res.regenerated ? ', regenerated' : ''} — ${res.recipes.map((r) => r.title).join(' | ')}`);
    } catch (e) {
      runs.push({ scenario: s.id, ok: false, error: (e as Error).message, latencyMs: Math.round(performance.now() - t0), recipes: [] });
      console.log(`  ${s.id}: FAILED ${(e as Error).message}`);
    }
  }
  const result = scoreBenchmark(scenarios, runs, raw);
  printSummary(result, mock);
  mkdirSync('data', { recursive: true });
  const stamp = startedAt.replace(/[:.]/g, '-');
  // Gemini keeps the original file name; other providers get their own, so runs are never mixed up.
  const tag = mock ? 'MOCK-' : base.name === 'gemini' ? '' : `${base.name}-`;
  const out = `data/bench-recipes-${tag}${stamp}.json`;
  if (base.usage) console.log(`Token usage: ${base.usage.calls} successful call(s), ${base.usage.inputTokens} input, ${base.usage.outputTokens} output tokens`);
  writeFileSync(
    out,
    JSON.stringify({ startedAt, provider: base.name, model: base.model, effort: 'effort' in base ? (base.effort ?? 'model default') : undefined, usage: base.usage, node: process.version, localToday: localDate(new Date(), 'Asia/Bangkok'), timeoutMs, scenarios, runs, raw, aiLogs: logs, ...result }, null, 2),
  );
  const ratingsOut = out.replace(/\.json$/, '-ratings.csv');
  writeFileSync(ratingsOut, ratingsTemplate(runs, scenarios));
  console.log(`\nSaved ${out}\nRating sheet ${ratingsOut} (fill usefulness 1–5 and violation y/n, then --rescore ${out} --ratings <sheet>)`);
}

const rescoreFile = arg('--rescore');
try {
  if (arg('--sheet')) sheet(arg('--sheet')!);
  else if (rescoreFile) rescore(rescoreFile, arg('--ratings'));
  else await run();
} catch (e) {
  console.error('ABORTED:', (e as Error).message);
  process.exit(2);
}
