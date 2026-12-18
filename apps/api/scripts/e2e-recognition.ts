/**
 * Weeks 8–10 business flow: photo → backend (Sharp) → Supabase Storage → REAL Gemini →
 * Zod-checked candidates → user confirms → inventory. Runs the same code path as the app.
 *
 *   cd apps/api
 *   npm run e2e:recognition                       # photos from docs/test-records/raw/2026-12-18/poc4/photos
 *   npm run e2e:recognition -- <photo-dir>        # your own photos (.jpg/.jpeg/.png)
 *
 * Reads apps/api/.env (never committed): GEMINI_API_KEY, optional GEMINI_MODEL,
 * SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, POC_USER_A_EMAIL, POC_USER_A_PASSWORD.
 * If <photo-dir> contains labels.txt ("file: name, name"), simple name hits are printed;
 * these are a smoke indicator only, NOT the Track-1 benchmark (that needs 50–60 own photos).
 *
 * Every check is a real network call. Results (including raw candidates) are written to
 * data/e2e-recognition-<timestamp>.json (email masked, no tokens). Photos uploaded and items
 * created here are deleted at the end.
 */
import 'dotenv/config';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import request from 'supertest';
import { GeminiProvider } from '../src/ai/geminiProvider.js';
import { createApp } from '../src/app.js';
import { createSupabaseVerifier } from '../src/auth/supabaseVerifier.js';
import { CATEGORIES } from '../src/domain/constants.js';
import { addDays } from '../src/domain/urgency.js';
import type { AiLogEntry } from '../src/lib/aiLog.js';
import { PHOTO_BUCKET, SupabaseRepository, supabasePhotoStore } from '../src/repo/supabase.js';

const env = (k: string) => {
  const v = process.env[k];
  if (!v) {
    console.error(`Missing ${k} in apps/api/.env — see docs/SETUP_GUIDE_ZH.md and docs/SUPABASE_SETUP_ZH.md`);
    process.exit(1);
  }
  return v;
};
const url = env('SUPABASE_URL').replace(/\/$/, '');
const publishableKey = env('SUPABASE_PUBLISHABLE_KEY');
const account = { email: env('POC_USER_A_EMAIL'), password: env('POC_USER_A_PASSWORD') };
const geminiKey = env('GEMINI_API_KEY');
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const dir = process.argv[2] || '../../docs/test-records/raw/2026-12-18/poc4/photos';
const TAG = '[E2E-AI]';
const LATENCY_LIMIT_MS = 10_000; // PoC-4 / Track 1 p95 bound

type Check = { id: string; group: string; expect: string; actual: string; pass: boolean; ms: number };
const checks: Check[] = [];
async function check(group: string, id: string, expect: string, fn: () => Promise<{ pass: boolean; actual: string }>) {
  const t0 = performance.now();
  let r: { pass: boolean; actual: string };
  try {
    r = await fn();
  } catch (e) {
    r = { pass: false, actual: `exception: ${(e as Error).message}` };
  }
  const c = { id, group, expect, actual: r.actual, pass: r.pass, ms: Math.round(performance.now() - t0) };
  checks.push(c);
  console.log(`${c.pass ? 'PASS' : 'FAIL'}  [${group}] ${id} — expected ${expect}; got ${c.actual} (${c.ms} ms)`);
}
const mask = (email: string) => email.replace(/^(.).*(@.*)$/, '$1***$2');
const norm = (s: string) => s.toLowerCase().replace(/s$/, '').trim();

function readLabels(): Record<string, string[]> {
  const f = join(dir, 'labels.txt');
  if (!existsSync(f)) return {};
  const out: Record<string, string[]> = {};
  for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^:]+):\s*(.*)$/);
    if (m) out[m[1]!.trim()] = m[2]!.split(',').map((x) => norm(x)).filter(Boolean);
  }
  return out;
}

async function main() {
  const startedAt = new Date().toISOString();
  const photos = readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort();
  if (!photos.length) throw new Error(`No .jpg/.png photos in ${dir}`);
  console.log(`W8–10 recognition flow: ${photos.length} photo(s) from ${dir}, model ${model}, Supabase ${new URL(url).host}, ${startedAt}\n`);

  const client = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: signed, error } = await client.auth.signInWithPassword(account);
  if (error || !signed.session) throw new Error(`Sign-in failed: ${error?.message ?? 'no session'}`);
  const token = signed.session.access_token;
  const userId = signed.session.user.id;
  const H = { Authorization: `Bearer ${token}` };
  const userDb = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: H } });

  const aiLogs: AiLogEntry[] = [];
  const cfg = { url, publishableKey };
  const app = createApp({
    repo: new SupabaseRepository(cfg),
    photos: supabasePhotoStore(cfg),
    verifier: createSupabaseVerifier({ supabaseUrl: url }),
    ai: new GeminiProvider(geminiKey, model),
    aiLog: async (e) => void aiLogs.push(e),
    aiTimeoutMs: 15_000,
    aiRateLimitPerMinute: 1000, // the script paces itself; the 10/min limit is covered by unit tests
  });
  const api = {
    get: (p: string) => request(app).get(`/api/v1${p}`).set(H),
    post: (p: string, b: object) => request(app).post(`/api/v1${p}`).set(H).send(b),
    del: (p: string) => request(app).delete(`/api/v1${p}`).set(H),
    upload: (buf: Buffer, name: string, type: string) => request(app).post('/api/v1/recognitions').set(H).attach('photo', buf, { filename: name, contentType: type }),
  };

  const leftovers = ((await api.get('/items?status=all')).body.items ?? []).filter((i: { name: string }) => i.name.startsWith(TAG));
  for (const i of leftovers) await api.del(`/items/${i.id}`);
  const countItems = async () => ((await api.get('/items?status=all')).body.items ?? []).length as number;

  /* ---------- contract ---------- */
  await check('contract', 'no-token-401', '401', async () => {
    const r = await request(app).post('/api/v1/recognitions').attach('photo', readFileSync(join(dir, photos[0]!)), 'p.jpg');
    return { pass: r.status === 401, actual: String(r.status) };
  });
  await check('contract', 'no-file-400', '400', async () => {
    const r = await request(app).post('/api/v1/recognitions').set(H);
    return { pass: r.status === 400, actual: String(r.status) };
  });
  await check('contract', 'not-an-image-415', '415', async () => {
    const r = await api.upload(Buffer.from('hello'), 'a.txt', 'text/plain');
    return { pass: r.status === 415, actual: String(r.status) };
  });

  /* ---------- recognition per photo ---------- */
  const labels = readLabels();
  const itemsBefore = await countItems();
  const listPhotos = async () => {
    const { data, error: e } = await userDb.storage.from(PHOTO_BUCKET).list(userId, { limit: 1000 });
    if (e) throw new Error(`Storage list failed: ${e.message}`);
    return (data ?? []).length;
  };
  const photosBefore = await listPhotos();
  const per: { file: string; status: number; latencyMs?: number; strictValid?: boolean; imageBytes?: number; photoPath?: string | null; items?: { name: string; category: string; confidence?: number }[]; expected?: string[]; hits?: string[] }[] = [];
  for (const f of photos) {
    const buf = readFileSync(join(dir, f));
    let body: Record<string, unknown> = {};
    await check('recognition', f, '200, Zod-valid candidates, < 10 s, ≤ 1 MB, photo in own Storage folder, no freshness fields', async () => {
      const r = await api.upload(buf, f, f.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
      body = r.body;
      const items = (r.body.items ?? []) as { name: string; category: string; confidence?: number }[];
      const fieldsOk = items.every((i) => Object.keys(i).every((k) => ['name', 'category', 'confidence'].includes(k)) && CATEGORIES.includes(i.category as never));
      const ok =
        r.status === 200 &&
        r.body.requiresConfirmation === true &&
        fieldsOk &&
        r.body.latencyMs < LATENCY_LIMIT_MS &&
        r.body.imageBytes < 1024 * 1024 &&
        typeof r.body.photoPath === 'string' &&
        r.body.photoPath.startsWith(`${userId}/`);
      return {
        pass: ok,
        actual: `${r.status} ${items.length} item(s) [${items.map((i) => `${i.name}/${i.category}`).join(', ')}] ${r.body.latencyMs} ms ${(r.body.imageBytes / 1024).toFixed(0)} KB strict=${r.body.strictValid} photo=${r.body.photoPath ? 'stored' : 'NOT stored'}${r.status !== 200 ? ` ${JSON.stringify(r.body.error)}` : ''}`,
      };
    });
    const items = (body.items ?? []) as { name: string; category: string; confidence?: number }[];
    const expected = labels[f];
    const got = new Set(items.map((i) => norm(i.name)));
    per.push({
      file: f,
      status: body.items ? 200 : 0,
      latencyMs: body.latencyMs as number,
      strictValid: body.strictValid as boolean,
      imageBytes: body.imageBytes as number,
      photoPath: body.photoPath as string | null,
      items,
      expected,
      hits: expected?.filter((e) => [...got].some((g) => g === e || g.includes(e) || e.includes(g))),
    });
  }

  /* ---------- HITL: nothing saved until confirmed ---------- */
  await check('hitl', 'recognition-writes-no-items', `item count unchanged (${itemsBefore})`, async () => {
    const n = await countItems();
    return { pass: n === itemsBefore, actual: `${n}` };
  });

  /* ---------- Storage ---------- */
  const stored = per.map((p) => p.photoPath).filter((p): p is string => !!p);
  await check('storage', 'photo-readable-by-owner', 'download OK, JPEG, same size as reported', async () => {
    const first = per.find((p) => p.photoPath);
    if (!first) return { pass: false, actual: 'no photo stored' };
    const { data, error: e } = await userDb.storage.from(PHOTO_BUCKET).download(first.photoPath!);
    if (e || !data) return { pass: false, actual: e?.message ?? 'no data' };
    const b = Buffer.from(await data.arrayBuffer());
    const jpeg = b[0] === 0xff && b[1] === 0xd8;
    return { pass: jpeg && b.length === first.imageBytes, actual: `${b.length} bytes jpeg=${jpeg}` };
  });

  /* ---------- confirm → inventory (user-edited candidates + storage reference) ---------- */
  const firstWithItems = per.find((p) => p.items?.length);
  const created: string[] = [];
  await check('confirm', 'confirmed-candidates-saved', '201 for each confirmed item, expiry from storage reference, on the dashboard', async () => {
    if (!firstWithItems) return { pass: false, actual: 'no photo returned candidates' };
    const chosen = firstWithItems.items!.slice(0, 2);
    const statuses: string[] = [];
    for (const c of chosen) {
      const zone = ['grains_pasta', 'canned_jarred', 'snacks', 'condiments_sauces', 'spices_herbs'].includes(c.category) ? 'pantry' : 'fridge';
      const ref = await api.get(`/references/shelf-life?category=${c.category}&zone=${zone}&name=${encodeURIComponent(c.name)}`);
      // No reference (e.g. salt / "other") → the app makes the user type a date (FR-F3-01); do the same here.
      const fromRef = Boolean(ref.body.suggestedExpiryDate);
      const expiryDate = fromRef ? ref.body.suggestedExpiryDate : addDays(new Date().toISOString().slice(0, 10), 30);
      const r = await api.post('/items', { name: `${TAG} ${c.name}`, category: c.category, zone, quantity: 1, unit: 'pcs', expiryDate, expirySource: fromRef ? 'reference' : 'manual' });
      if (r.status === 201) created.push(r.body.id);
      statuses.push(`${c.name}:${ref.status}/${fromRef ? `${ref.body.days}d` : 'no-ref→user date'}→${r.status}`);
    }
    const dash = (await api.get('/items')).body.items as { id: string }[];
    const onDash = created.every((id) => dash.some((d) => d.id === id));
    return { pass: created.length === chosen.length && onDash, actual: `${statuses.join(' ')} onDashboard=${onDash}` };
  });

  /* ---------- cleanup ---------- */
  for (const id of created) await api.del(`/items/${id}`);
  let removedPhotos = 0;
  if (stored.length) {
    const { data } = await userDb.storage.from(PHOTO_BUCKET).remove(stored);
    removedPhotos = data?.length ?? 0;
  }
  await check('cleanup', 'test-data-removed', `0 ${TAG} items, ${stored.length} photo(s) removed`, async () => {
    const left = ((await api.get('/items?status=all')).body.items ?? []).filter((i: { name: string }) => i.name.startsWith(TAG));
    return { pass: left.length === 0 && removedPhotos === stored.length, actual: `${left.length} items left, ${removedPhotos}/${stored.length} photos removed` };
  });

  await check('cleanup', 'no-orphan-photos', `photo count back to ${photosBefore} (failed recognitions delete their photo)`, async () => {
    const n = await listPhotos();
    return { pass: n === photosBefore, actual: `${n}` };
  });

  /* ---------- summary ---------- */
  const lat = aiLogs.filter((l) => l.kind === 'recognition').map((l) => l.latencyMs).sort((a, b) => a - b);
  const mean = lat.length ? Math.round(lat.reduce((a, b) => a + b, 0) / lat.length) : null;
  const p95 = lat.length ? lat[Math.min(lat.length - 1, Math.ceil(lat.length * 0.95) - 1)] : null;
  const passed = checks.filter((c) => c.pass).length;
  console.log(`\nRESULT: ${passed}/${checks.length} checks passed`);
  console.log(`Gemini recognition calls: ${lat.length}, usable ${aiLogs.filter((l) => l.kind === 'recognition' && l.usable).length}, strict-valid ${aiLogs.filter((l) => l.kind === 'recognition' && l.strictSchemaValid).length}, mean ${mean} ms, p95 ${p95} ms, max ${lat.at(-1) ?? null} ms`);
  if (Object.keys(labels).length) {
    console.log('\nName hits vs labels.txt (smoke indicator, not the benchmark):');
    for (const p of per) if (p.expected) console.log(`  ${p.file}: ${p.hits?.length ?? 0}/${p.expected.length}  got [${(p.items ?? []).map((i) => i.name).join(', ')}]`);
  }

  mkdirSync('data', { recursive: true });
  const file = `data/e2e-recognition-${startedAt.replace(/[:.]/g, '-')}.json`;
  writeFileSync(
    file,
    JSON.stringify(
      {
        startedAt,
        model,
        supabaseProjectHost: new URL(url).host,
        account: mask(account.email),
        photoDir: dir,
        node: process.version,
        passed,
        total: checks.length,
        latency: { calls: lat.length, meanMs: mean, p95Ms: p95, maxMs: lat.at(-1) ?? null },
        checks,
        photos: per.map((p) => ({ ...p, photoPath: p.photoPath ? '<user>/' + p.photoPath.split('/').pop() : null })),
        aiLogs,
      },
      null,
      2,
    ),
  );
  console.log(`\nSaved ${file}`);
  process.exit(passed === checks.length ? 0 : 1);
}

main().catch((e) => {
  console.error('ABORTED:', (e as Error).message);
  process.exit(2);
});
