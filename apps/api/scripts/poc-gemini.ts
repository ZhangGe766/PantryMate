/**
 * PoC-4: call the REAL Gemini API from the backend code path and record latency/validity.
 *
 *   GEMINI_API_KEY=... npx tsx scripts/poc-gemini.ts <photo-dir> [runs]
 *
 * - Sends every .jpg/.jpeg/.png in <photo-dir> through RecognitionService (Sharp + Zod).
 * - Runs `runs` (default 5) recipe generations through RecipeService.
 * - Runs the malformed-output fallback check with a deliberately broken provider.
 * - Prints a JSON summary and writes raw per-call results to data/poc4-<timestamp>.json.
 * Nothing here is estimated: every number comes from a real call in this run.
 */
import 'dotenv/config';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { GeminiProvider } from '../src/ai/geminiProvider.js';
import type { AiProvider } from '../src/ai/provider.js';
import type { AiLogEntry } from '../src/lib/aiLog.js';
import { MemoryRepository } from '../src/repo/memory.js';
import { InventoryService, ProfileService } from '../src/services/inventory.js';
import { RecognitionService } from '../src/services/recognition.js';
import { RecipeService } from '../src/services/recipes.js';

const key = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';
const dir = process.argv[2];
const runs = Number(process.argv[3] ?? 5);
if (!key || !dir) {
  console.error('Usage: GEMINI_API_KEY=... npx tsx scripts/poc-gemini.ts <photo-dir> [runs]');
  process.exit(1);
}

const logs: AiLogEntry[] = [];
const log = async (e: AiLogEntry) => void logs.push(e);
const gemini = new GeminiProvider(key, model);
const repo = new MemoryRepository();
const profiles = new ProfileService(repo);
const inventory = new InventoryService(repo, profiles);
const recognition = new RecognitionService(gemini, log, 15_000);
const recipes = new RecipeService(gemini, log, 15_000, inventory, profiles);

const results: unknown[] = [];
const photos = readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f));
for (const f of photos) {
  try {
    const r = await recognition.recognize('poc', readFileSync(join(dir, f)));
    results.push({ kind: 'recognition', file: f, ok: true, items: r.items, latencyMs: r.latencyMs, strictValid: r.strictValid, imageBytes: r.imageBytes });
  } catch (e) {
    results.push({ kind: 'recognition', file: f, ok: false, error: String((e as Error).message) });
  }
}

await profiles.update('poc', { allergies: ['peanuts'], diets: ['vegetarian'] });
const today = new Date().toISOString().slice(0, 10);
const add = (name: string, category: 'vegetables' | 'dairy' | 'eggs', days: number) => {
  const d = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  return inventory.create('poc', { name, category, quantity: 1, unit: 'pcs', zone: 'fridge', expiryDate: d, expirySource: 'manual' });
};
const ids = [(await add('tomato', 'vegetables', 1)).id, (await add('spinach', 'vegetables', 2)).id, (await add('egg', 'eggs', 10)).id, (await add('milk', 'dairy', 5)).id];
for (let i = 0; i < runs; i++) {
  try {
    const r = await recipes.generate('poc', { itemIds: ids, confirmedIngredients: [], count: 3, includeExpiringInventory: false });
    results.push({ kind: 'recipes', run: i, ok: true, count: r.recipes.length, rejected: r.rejected, latencyMs: r.latencyMs, strictValid: r.strictValid, recipes: r.recipes });
  } catch (e) {
    results.push({ kind: 'recipes', run: i, ok: false, error: String((e as Error).message) });
  }
}

// Malformed-output fallback: provider that always returns broken JSON.
const broken: AiProvider = { name: 'mock', model: 'broken', recognize: async () => '{"items": [', generate: async () => 'not json' };
let fallback = 'not triggered';
try {
  await new RecipeService(broken, log, 5000, inventory, profiles).generate('poc', { itemIds: ids, confirmedIngredients: [], count: 1, includeExpiringInventory: false });
} catch (e) {
  fallback = `handled: ${(e as { status?: number }).status} ${(e as Error).message}`;
}

const lat = (k: string) => logs.filter((l) => l.kind === k && l.provider === 'gemini').map((l) => l.latencyMs).sort((a, b) => a - b);
const p95 = (a: number[]) => (a.length ? a[Math.min(a.length - 1, Math.ceil(a.length * 0.95) - 1)] : null);
const mean = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);
const summary = {
  date: new Date().toISOString(),
  model,
  today,
  recognition: { calls: lat('recognition').length, meanMs: mean(lat('recognition')), p95Ms: p95(lat('recognition')), maxMs: lat('recognition').at(-1) ?? null },
  recipes: { calls: lat('recipes').length, meanMs: mean(lat('recipes')), p95Ms: p95(lat('recipes')), maxMs: lat('recipes').at(-1) ?? null },
  geminiCalls: logs.filter((l) => l.provider === 'gemini').length,
  usable: logs.filter((l) => l.provider === 'gemini' && l.usable).length,
  strictValid: logs.filter((l) => l.provider === 'gemini' && l.strictSchemaValid).length,
  fallback,
};
mkdirSync('data', { recursive: true });
const out = `data/poc4-${Date.now()}.json`;
writeFileSync(out, JSON.stringify({ summary, logs, results }, null, 2));
console.log(JSON.stringify(summary, null, 2));
console.log(`Raw results: ${out}`);
