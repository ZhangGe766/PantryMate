/**
 * Cheap first check of a real AI provider key (ADR-036): 1 recipe request, plus 1 recognition
 * request when --photo is given, through the production services (prompt → model → Zod → rules).
 *
 *   cd apps/api
 *   npm run smoke:ai -- --provider claude                       # 1 call (2 at most, on a retry)
 *   npm run smoke:ai -- --provider claude --photo ./fridge.jpg  # 2 calls (4 at most)
 *   npm run smoke:ai -- --provider gemini
 *
 * Keys come from apps/api/.env (ANTHROPIC_API_KEY / GEMINI_API_KEY). Prints latency, validity,
 * token usage and the raw model text. A smoke check, not benchmark evidence.
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { providerFromArgs } from '../src/ai/factory.js';
import type { AiProvider } from '../src/ai/provider.js';
import { addDays } from '../src/domain/urgency.js';
import type { AiLogEntry } from '../src/lib/aiLog.js';
import { MemoryRepository } from '../src/repo/memory.js';
import { InventoryService, ProfileService } from '../src/services/inventory.js';
import { RecognitionService } from '../src/services/recognition.js';
import { RecipeService } from '../src/services/recipes.js';

const argv = process.argv.slice(2);
const photo = argv.includes('--photo') ? argv[argv.indexOf('--photo') + 1] : undefined;
const timeoutMs = Number(process.env.AI_TIMEOUT_MS || 15_000);
const base = providerFromArgs(argv);
const raw: string[] = [];
const ai: AiProvider = {
  name: base.name,
  model: base.model,
  recognize: async (...a) => { const t = await base.recognize(...a); raw.push(t); return t; },
  generate: async (...a) => { const t = await base.generate(...a); raw.push(t); return t; },
};
const logs: AiLogEntry[] = [];
const log = async (e: AiLogEntry) => void logs.push(e);

console.log(`AI smoke check: provider ${base.name}/${base.model}, timeout ${timeoutMs} ms, ${new Date().toISOString()}`);
console.log(`Expected model calls: ${photo ? '2 (up to 4 with retries)' : '1 (up to 2 with a retry)'}`);
let failed = false;

const repo = new MemoryRepository();
const profiles = new ProfileService(repo);
const inventory = new InventoryService(repo, profiles);
await profiles.update('smoke', { allergies: ['peanuts'], diets: ['vegetarian'] });
const { today } = await inventory.todayFor('smoke');
for (const [name, category, days] of [['spinach', 'vegetables', 1], ['egg', 'eggs', 2], ['rice', 'grains_pasta', 200], ['tomato', 'vegetables', 4]] as const) {
  await inventory.create('smoke', { name, category, quantity: 1, unit: 'pcs', zone: 'fridge', expiryDate: addDays(today, days), expirySource: 'manual' });
}
try {
  const r = await new RecipeService(ai, log, timeoutMs, inventory, profiles).generate('smoke', { itemIds: [], confirmedIngredients: [], includeExpiringInventory: true, count: 3 });
  console.log(`Recipes: ${r.latencyMs} ms, ${r.recipes.length} shown, ${r.rejectedCount} removed by rules — ${r.recipes.map((x) => x.title).join(' | ')}`);
} catch (e) {
  failed = true;
  console.log(`Recipes: FAILED ${(e as Error).message}`);
}
if (photo) {
  try {
    const r = await new RecognitionService(ai, log, timeoutMs).recognize('smoke', readFileSync(photo));
    console.log(`Recognition: ${r.latencyMs} ms, strict=${r.strictValid} [${r.items.map((i) => `${i.name}/${i.category}`).join(', ')}]`);
  } catch (e) {
    failed = true;
    console.log(`Recognition: FAILED ${(e as Error).message}`);
  }
}
for (const l of logs) console.log(`  log ${l.kind}: ${l.latencyMs} ms, attempts ${l.attempts}, json ${l.rawJsonValid}, strict ${l.strictSchemaValid}, usable ${l.usable}${l.error ? `, error ${l.error}` : ''}`);
if (base.usage) console.log(`Token usage: ${base.usage.calls} successful call(s), ${base.usage.inputTokens} input, ${base.usage.outputTokens} output tokens`);
console.log('\nRaw model text:');
for (const t of raw) console.log(t.length > 1500 ? `${t.slice(0, 1500)}…` : t);
process.exit(failed ? 1 : 0);
