/**
 * Track 1 benchmark: AI ingredient recognition (proposal §3.9 Table 3.7).
 *
 *   cd apps/api
 *   npm run bench:recognition -- <photo-dir>                 # needs <photo-dir>/labels.json
 *   npm run bench:recognition -- --rescore <result.json>     # recompute metrics from a saved run
 *
 * labels.json: { "p01.jpg": [ { "name": "egg", "category": "eggs", "aliases": ["eggs"] } ], ... }
 * Categories: see src/domain/constants.ts. Format and matching rule: docs/test-records/ai-benchmark/README.md
 *
 * Each photo goes through the production code path (Sharp normalisation → Gemini → Zod), with
 * the REAL model (GEMINI_API_KEY in apps/api/.env). The model's raw text, the parsed candidates,
 * latency, the labels and the computed metrics are written to
 * data/bench-recognition-<timestamp>.json so every number can be recomputed.
 * No photo is stored in Supabase by this script.
 */
import 'dotenv/config';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { GeminiProvider } from '../src/ai/geminiProvider.js';
import type { AiProvider } from '../src/ai/provider.js';
import { checkLabels, scoreDataset, type CallRecord, type Labels } from '../src/eval/recognitionScore.js';
import type { AiLogEntry } from '../src/lib/aiLog.js';
import { RecognitionService } from '../src/services/recognition.js';

function printSummary(r: ReturnType<typeof scoreDataset>) {
  const m = r.metrics;
  const row = (k: string, v: unknown, target: string, pass: boolean) => console.log(`  ${k.padEnd(18)} ${String(v ?? '-').padEnd(10)} target ${target.padEnd(8)} ${pass ? 'PASS' : 'FAIL'}`);
  console.log(`\nPhotos ${m.photos}, labelled items ${m.labelledItems}, TP ${m.tp}, FP ${m.fp}, FN ${m.fn}`);
  row('Precision %', m.precision, '>= 85', r.pass.precision);
  row('Recall %', m.recall, '>= 80', r.pass.recall);
  row('F1 %', m.f1, '>= 82', r.pass.f1);
  row('Category acc. %', m.categoryAccuracy, '>= 90', r.pass.categoryAccuracy);
  row('JSON validity %', m.jsonValidity, '100', r.pass.jsonValidity);
  row('Latency mean ms', m.meanMs, '<= 5000', r.pass.meanMs);
  row('Latency p95 ms', m.p95Ms, '<= 10000', r.pass.p95Ms);
  console.log(`  (usable answers ${m.usableRate} %, max latency ${m.maxMs} ms)`);
  if (r.unlabelled.length) console.log(`  Not scored (no labels): ${r.unlabelled.join(', ')}`);
  for (const p of r.photos) if (p.fp || p.fn) console.log(`  ${p.file}: missed [${p.missed.join(', ')}] extra [${p.falsePositives.join(', ')}]`);
}

async function rescore(file: string) {
  const saved = JSON.parse(readFileSync(file, 'utf8')) as { labels: Labels; calls: CallRecord[] };
  const r = scoreDataset(saved.labels, saved.calls);
  console.log(`Rescored ${file}`);
  printSummary(r);
}

async function run(dir: string) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('Missing GEMINI_API_KEY in apps/api/.env');
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const labels = JSON.parse(readFileSync(join(dir, 'labels.json'), 'utf8')) as Labels;
  const problems = checkLabels(labels);
  if (problems.length) throw new Error(`labels.json problems:\n  ${problems.join('\n  ')}`);
  const photos = readdirSync(dir).filter((f) => /\.(jpe?g|png|webp|heic)$/i.test(f)).sort();
  const missingPhotos = Object.keys(labels).filter((f) => !photos.includes(f));
  if (missingPhotos.length) throw new Error(`labels.json names photos that are not in ${dir}: ${missingPhotos.join(', ')}`);

  // Keep the model's raw text for every attempt (CLAUDE.md: keep raw outputs for re-scoring).
  const gemini = new GeminiProvider(key, model);
  const raw: { file: string; attempt: number; text: string }[] = [];
  let current = '';
  let attempt = 0;
  const recording: AiProvider = {
    name: gemini.name,
    model: gemini.model,
    recognize: async (...args) => {
      const text = await gemini.recognize(...args);
      raw.push({ file: current, attempt: ++attempt, text });
      return text;
    },
    generate: (...args) => gemini.generate(...args),
  };
  const logs: AiLogEntry[] = [];
  const service = new RecognitionService(recording, async (e) => void logs.push(e), 15_000);

  const startedAt = new Date().toISOString();
  console.log(`Track 1 recognition benchmark: ${photos.length} photo(s), ${Object.keys(labels).length} labelled, model ${model}, ${startedAt}`);
  const calls: CallRecord[] = [];
  for (const f of photos) {
    current = f;
    attempt = 0;
    try {
      const r = await service.recognize('bench', readFileSync(join(dir, f)));
      calls.push({ file: f, ok: true, latencyMs: r.latencyMs, strictValid: r.strictValid, items: r.items.map((i) => ({ name: i.name, category: i.category })) });
      console.log(`  ${f}: ${r.latencyMs} ms strict=${r.strictValid} [${r.items.map((i) => `${i.name}/${i.category}`).join(', ')}]`);
    } catch (e) {
      const ms = logs.at(-1)?.latencyMs ?? null;
      calls.push({ file: f, ok: false, latencyMs: ms, strictValid: false, items: [] });
      console.log(`  ${f}: FAILED ${(e as Error).message}`);
    }
  }
  const result = scoreDataset(labels, calls);
  printSummary(result);
  mkdirSync('data', { recursive: true });
  const out = `data/bench-recognition-${startedAt.replace(/[:.]/g, '-')}.json`;
  writeFileSync(out, JSON.stringify({ startedAt, model, node: process.version, photoDir: dir, labels, calls, raw, aiLogs: logs, ...result }, null, 2));
  console.log(`\nSaved ${out} (copy it and the photos + labels.json into docs/test-records/raw/<date>/ai-benchmark/)`);
}

const args = process.argv.slice(2);
const main = args[0] === '--rescore' && args[1] ? rescore(args[1]) : args[0] ? run(args[0]) : Promise.reject(new Error('Usage: npm run bench:recognition -- <photo-dir> | --rescore <result.json>'));
main.catch((e) => {
  console.error('ABORTED:', (e as Error).message);
  process.exit(2);
});
