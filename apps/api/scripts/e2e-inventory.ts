/**
 * Weeks 4–7 business flow against the REAL Supabase project and the REAL Open Food Facts API.
 *
 *   cd apps/api
 *   npm run e2e:inventory
 *
 * Flow covered (SRS F1 profile, F2 inventory + barcode, F3 dashboard + storage reference):
 *   profile save/validate → storage reference → manual add (Fridge/Freezer/Pantry) →
 *   dashboard groups, counts and order → zone filter → quantity edit → consumed / discarded
 *   leave the dashboard → delete → barcode lookup (own items → cache → Open Food Facts) →
 *   not-found keeps the barcode → manual save → next scan finds it in the user's own items.
 *
 * Reads apps/api/.env (never committed): SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY,
 * POC_USER_A_EMAIL, POC_USER_A_PASSWORD, optional SUPABASE_SECRET_KEY (barcode cache writes),
 * optional E2E_BARCODES (comma-separated; defaults to the 6 real EAN-13 codes from PoC-3).
 *
 * Every check is a real network call. Results are printed and written to
 * data/e2e-inventory-<timestamp>.json (email masked, no tokens). Items created here are
 * tagged "[E2E]" and deleted at the end (the profile is restored to its previous values).
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import request from 'supertest';
import { MockProvider } from '../src/ai/mockProvider.js';
import { createApp } from '../src/app.js';
import { devVerifier } from '../src/auth/index.js';
import { createSupabaseVerifier } from '../src/auth/supabaseVerifier.js';
import { addDays } from '../src/domain/urgency.js';
import { MemoryRepository } from '../src/repo/memory.js';
import { SupabaseRepository } from '../src/repo/supabase.js';

const env = (k: string) => {
  const v = process.env[k];
  if (!v) {
    console.error(`Missing ${k} in apps/api/.env — see docs/SUPABASE_SETUP_ZH.md`);
    process.exit(1);
  }
  return v;
};
/**
 * E2E_BACKEND=memory runs the same flow on the in-memory repository with a dev token
 * (no Supabase, Open Food Facts still live). It is a smoke run only, never evidence for Supabase.
 */
const memoryMode = process.env.E2E_BACKEND === 'memory';
const url = memoryMode ? 'memory://local' : env('SUPABASE_URL').replace(/\/$/, '');
const publishableKey = memoryMode ? '' : env('SUPABASE_PUBLISHABLE_KEY');
const account = memoryMode
  ? { email: 'dev@memory.local', password: '' }
  : { email: env('POC_USER_A_EMAIL'), password: env('POC_USER_A_PASSWORD') };
const secretKey = process.env.SUPABASE_SECRET_KEY || undefined;
const DEFAULT_BARCODES = ['8851959143711', '8858223030586', '8850389115572', '8850389115589', '6911657934553', '6914036011500'];
const barcodes = (process.env.E2E_BARCODES ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const realCodes = barcodes.length ? barcodes : DEFAULT_BARCODES;
/** Known Open Food Facts product, used as a positive control for the live lookup. */
const CONTROL_CODE = '3017620422003';
const TAG = '[E2E]';

type Check = { id: string; group: string; expect: string; actual: string; pass: boolean; ms: number };
const checks: Check[] = [];
const barcodeLog: { code: string; call: number; status: number; source?: string; name?: string; category?: string; ms: number }[] = [];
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

async function main() {
  const startedAt = new Date().toISOString();
  console.log(`W4–7 inventory flow against ${url} at ${startedAt}${memoryMode ? '  (MEMORY SMOKE RUN — not Supabase evidence)' : ''}`);
  const cacheWrites = memoryMode || !!secretKey;
  console.log(`Barcode cache writes: ${cacheWrites ? 'ON' : 'OFF (no secret key; lookups fall back to own items / OFF)'}\n`);

  let token = 'dev.e2e_user';
  if (!memoryMode) {
    const client = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: signed, error } = await client.auth.signInWithPassword(account);
    if (error || !signed.session) throw new Error(`Sign-in failed: ${error?.message ?? 'no session'}`);
    token = signed.session.access_token;
  }
  const H = { Authorization: `Bearer ${token}` };

  const cfg = { url, publishableKey, secretKey };
  const app = createApp({
    repo: memoryMode ? new MemoryRepository() : new SupabaseRepository(cfg),
    verifier: memoryMode ? devVerifier : createSupabaseVerifier({ supabaseUrl: url }),
    ai: new MockProvider(), // AI is not part of this flow; no AI endpoint is called
    aiLog: async () => {},
    off: {
      baseUrl: process.env.OFF_BASE_URL || 'https://world.openfoodfacts.org',
      userAgent: process.env.OFF_USER_AGENT || 'PantryMate/0.1 (university senior project)',
    },
  });
  const api = {
    get: (p: string) => request(app).get(`/api/v1${p}`).set(H),
    post: (p: string, b: object) => request(app).post(`/api/v1${p}`).set(H).send(b),
    put: (p: string, b: object) => request(app).put(`/api/v1${p}`).set(H).send(b),
    patch: (p: string, b: object) => request(app).patch(`/api/v1${p}`).set(H).send(b),
    del: (p: string) => request(app).delete(`/api/v1${p}`).set(H),
  };

  /* Leftovers from an interrupted earlier run */
  const leftovers = ((await api.get('/items?status=all')).body.items ?? []).filter((i: { name: string }) => i.name.startsWith(TAG));
  for (const i of leftovers) await api.del(`/items/${i.id}`);
  if (leftovers.length) console.log(`(removed ${leftovers.length} leftover ${TAG} items from an earlier run)\n`);

  /* ---------- F1 profile ---------- */
  const before = (await api.get('/profile')).body;
  await check('profile', 'save-diet-and-allergies', '200 + values persisted on re-read', async () => {
    const w = await api.put('/profile', { allergies: ['peanuts', 'shellfish'], diets: ['halal'], timezone: 'Asia/Bangkok', notifyLeadDays: 2 });
    const r = await api.get('/profile');
    const ok = w.status === 200 && r.body.diets.join() === 'halal' && r.body.allergies.join() === 'peanuts,shellfish' && r.body.notifyLeadDays === 2;
    return { pass: ok, actual: `${w.status}; re-read diets=${r.body.diets} allergies=${r.body.allergies} lead=${r.body.notifyLeadDays}` };
  });
  await check('profile', 'unknown-diet-rejected', '400', async () => {
    const r = await api.put('/profile', { diets: ['keto'] });
    return { pass: r.status === 400, actual: String(r.status) };
  });
  await check('profile', 'bad-timezone-rejected', '400', async () => {
    const r = await api.put('/profile', { timezone: 'Mars/Base' });
    return { pass: r.status === 400, actual: String(r.status) };
  });

  /* ---------- today in the user's zone ---------- */
  const dash0 = (await api.get('/items')).body;
  const today: string = dash0.today;
  console.log(`\nUser-local today (${dash0.timezone}) = ${today}\n`);

  /* ---------- F3 storage reference ---------- */
  await check('reference', 'dairy-fridge', 'days > 0 and suggested = today + days, editable reference', async () => {
    const r = await api.get('/references/shelf-life?category=dairy&zone=fridge');
    const ok = r.status === 200 && r.body.days > 0 && r.body.suggestedExpiryDate === addDays(today, r.body.days);
    return { pass: ok, actual: `${r.status} days=${r.body.days} suggested=${r.body.suggestedExpiryDate} source="${r.body.source?.name}"` };
  });
  await check('reference', 'foodkeeper-product-match', 'Greek yogurt → FoodKeeper "Yogurt", 7–14 days, source verified', async () => {
    const r = await api.get('/references/shelf-life?category=dairy&zone=fridge&name=Greek%20yogurt');
    const ok = r.status === 200 && r.body.basis === 'product' && r.body.product?.name === 'Yogurt' && r.body.days === 7 && r.body.maxDays === 14 && r.body.suggestedExpiryDate === addDays(today, 7) && r.body.source?.verified === true;
    return { pass: ok, actual: `${r.status} basis=${r.body.basis} product=${r.body.product?.name} ${r.body.days}-${r.body.maxDays} suggested=${r.body.suggestedExpiryDate}` };
  });
  await check('reference', 'foodkeeper-use-by-instruction', 'Milk in fridge → status use_by, no invented date', async () => {
    const r = await api.get('/references/shelf-life?category=dairy&zone=fridge&name=Milk');
    return { pass: r.status === 200 && r.body.status === 'use_by' && r.body.suggestedExpiryDate === null, actual: `${r.status} status=${r.body.status} suggested=${r.body.suggestedExpiryDate}` };
  });
  await check('reference', 'meat-pantry-has-no-reference', 'days null (user enters date)', async () => {
    const r = await api.get('/references/shelf-life?category=meat&zone=pantry');
    return { pass: r.status === 200 && r.body.days === null && r.body.suggestedExpiryDate === null, actual: `${r.status} days=${r.body.days}` };
  });
  const ref = (await api.get('/references/shelf-life?category=vegetables&zone=fridge')).body;

  /* ---------- F2 manual add (one per urgency case and zone) ---------- */
  const plan = [
    { key: 'expired', name: `${TAG} Yoghurt`, category: 'dairy', zone: 'fridge', quantity: 2, unit: 'cups', expiryDate: addDays(today, -1), expirySource: 'printed' },
    { key: 'today', name: `${TAG} Bread`, category: 'bakery', zone: 'pantry', quantity: 1, unit: 'loaf', expiryDate: today, expirySource: 'printed' },
    { key: 'plus3', name: `${TAG} Chicken thighs`, category: 'poultry', zone: 'freezer', quantity: 500, unit: 'g', expiryDate: addDays(today, 3), expirySource: 'manual' },
    { key: 'plus4', name: `${TAG} Eggs`, category: 'eggs', zone: 'fridge', quantity: 10, unit: 'pcs', expiryDate: addDays(today, 4), expirySource: 'printed' },
    { key: 'reference', name: `${TAG} Spinach`, category: 'vegetables', zone: 'fridge', quantity: 1, unit: 'bag', expiryDate: ref.suggestedExpiryDate, expirySource: 'reference' },
  ] as const;
  const ids: Record<string, string> = {};
  for (const p of plan) {
    const { key, ...body } = p;
    await check('crud', `create-${key}`, '201', async () => {
      const r = await api.post('/items', body);
      ids[key] = r.body.id;
      return { pass: r.status === 201 && !!r.body.id, actual: `${r.status} ${r.body.zone ?? ''} ${r.body.expiryDate ?? ''} → ${r.body.urgency ?? r.body.error?.code}` };
    });
  }
  await check('crud', 'invalid-zone-rejected', '400', async () => {
    const r = await api.post('/items', { name: `${TAG} X`, category: 'other', quantity: 1, zone: 'garage', expiryDate: today });
    return { pass: r.status === 400, actual: String(r.status) };
  });
  await check('crud', 'impossible-date-rejected', '400', async () => {
    const r = await api.post('/items', { name: `${TAG} X`, category: 'other', quantity: 1, zone: 'fridge', expiryDate: '2027-02-30' });
    return { pass: r.status === 400, actual: String(r.status) };
  });
  await check('crud', 'missing-date-rejected', '400 (date is required, FR-F3-01)', async () => {
    const r = await api.post('/items', { name: `${TAG} X`, category: 'other', quantity: 1, zone: 'fridge' });
    return { pass: r.status === 400, actual: String(r.status) };
  });

  /* ---------- F3 dashboard ---------- */
  const mine = (d: { items: { name: string }[] }) => d.items.filter((i) => i.name.startsWith(TAG));
  const dash = (await api.get('/items')).body;
  const e2eItems = mine(dash) as { id: string; name: string; urgency: string; daysLeft: number; expiryDate: string }[];
  const urg = (k: string) => e2eItems.find((i) => i.id === ids[k]);
  await check('dashboard', 'expired-yesterday', 'expired, daysLeft -1', async () => ({
    pass: urg('expired')?.urgency === 'expired' && urg('expired')?.daysLeft === -1,
    actual: `${urg('expired')?.urgency} ${urg('expired')?.daysLeft}`,
  }));
  await check('dashboard', 'expires-today-is-soon', 'expiring_soon, daysLeft 0', async () => ({
    pass: urg('today')?.urgency === 'expiring_soon' && urg('today')?.daysLeft === 0,
    actual: `${urg('today')?.urgency} ${urg('today')?.daysLeft}`,
  }));
  await check('dashboard', 'today-plus-3-is-soon', 'expiring_soon, daysLeft 3', async () => ({
    pass: urg('plus3')?.urgency === 'expiring_soon' && urg('plus3')?.daysLeft === 3,
    actual: `${urg('plus3')?.urgency} ${urg('plus3')?.daysLeft}`,
  }));
  await check('dashboard', 'today-plus-4-is-fresh', 'fresh, daysLeft 4', async () => ({
    pass: urg('plus4')?.urgency === 'fresh' && urg('plus4')?.daysLeft === 4,
    actual: `${urg('plus4')?.urgency} ${urg('plus4')?.daysLeft}`,
  }));
  await check('dashboard', 'nearest-expiry-first', 'expiry dates ascending', async () => {
    const dates = dash.items.map((i: { expiryDate: string }) => i.expiryDate);
    const sorted = [...dates].sort();
    return { pass: dates.join() === sorted.join(), actual: e2eItems.map((i) => `${i.name.replace(TAG, '').trim()}:${i.expiryDate}`).join(', ') };
  });
  await check('dashboard', 'counts-include-new-items', 'counts grew by expired+1, soon+2, fresh+2', async () => {
    const d0 = dash0.counts;
    const d1 = dash.counts;
    const ok = d1.expired - d0.expired === 1 && d1.expiring_soon - d0.expiring_soon === 2 && d1.fresh - d0.fresh === 2;
    return { pass: ok, actual: `before ${JSON.stringify(d0)} after ${JSON.stringify(d1)}` };
  });
  await check('dashboard', 'zone-filter-fridge', 'only fridge items', async () => {
    const r = await api.get('/items?zone=fridge');
    const zones = new Set(r.body.items.map((i: { zone: string }) => i.zone));
    const names = mine(r.body).map((i) => i.name.replace(TAG, '').trim());
    return { pass: r.status === 200 && zones.size === 1 && zones.has('fridge') && names.length === 3, actual: `${r.status} zones=[${[...zones]}] e2e=[${names}]` };
  });

  /* ---------- F2 edit / consumed / discarded / delete ---------- */
  await check('crud', 'adjust-quantity', '200 + quantity 7.5', async () => {
    const r = await api.patch(`/items/${ids.plus4}`, { quantity: 7.5 });
    return { pass: r.status === 200 && r.body.quantity === 7.5, actual: `${r.status} quantity=${r.body.quantity}` };
  });
  await check('crud', 'edit-date-reclassifies', 'moving eggs to today+1 → expiring_soon', async () => {
    const r = await api.patch(`/items/${ids.plus4}`, { expiryDate: addDays(today, 1), expirySource: 'manual' });
    return { pass: r.status === 200 && r.body.urgency === 'expiring_soon', actual: `${r.status} ${r.body.urgency}` };
  });
  await check('crud', 'mark-consumed', '200 + status consumed', async () => {
    const r = await api.patch(`/items/${ids.today}`, { status: 'consumed' });
    return { pass: r.status === 200 && r.body.status === 'consumed', actual: `${r.status} ${r.body.status}` };
  });
  await check('crud', 'mark-discarded', '200 + status discarded', async () => {
    const r = await api.patch(`/items/${ids.expired}`, { status: 'discarded' });
    return { pass: r.status === 200 && r.body.status === 'discarded', actual: `${r.status} ${r.body.status}` };
  });
  await check('crud', 'closed-item-not-editable', '409', async () => {
    const r = await api.patch(`/items/${ids.today}`, { quantity: 3 });
    return { pass: r.status === 409, actual: String(r.status) };
  });
  await check('dashboard', 'consumed-discarded-leave-dashboard', 'absent from active list, present in history', async () => {
    const active = (await api.get('/items')).body.items.map((i: { id: string }) => i.id);
    const consumed = (await api.get('/items?status=consumed')).body.items.map((i: { id: string }) => i.id);
    const discarded = (await api.get('/items?status=discarded')).body.items.map((i: { id: string }) => i.id);
    const ok = !active.includes(ids.today) && !active.includes(ids.expired) && consumed.includes(ids.today) && discarded.includes(ids.expired);
    return { pass: ok, actual: `active has consumed:${active.includes(ids.today)} discarded:${active.includes(ids.expired)}; history ok:${consumed.includes(ids.today) && discarded.includes(ids.expired)}` };
  });
  await check('crud', 'delete', '204 then 404', async () => {
    const d = await api.del(`/items/${ids.reference}`);
    const g = await api.get(`/items/${ids.reference}`);
    return { pass: d.status === 204 && g.status === 404, actual: `${d.status} then ${g.status}` };
  });

  /* ---------- F2 barcode ---------- */
  async function lookup(code: string, call: number) {
    const t0 = performance.now();
    const r = await api.get(`/barcodes/${code}`);
    const entry = {
      code,
      call,
      status: r.status,
      source: r.body.source,
      name: r.body.product?.name,
      category: r.body.product?.category,
      ms: Math.round(performance.now() - t0),
    };
    barcodeLog.push(entry);
    return { r, entry };
  }
  await check('barcode', 'invalid-check-digit', '400', async () => {
    const r = await api.get('/barcodes/3017620422004');
    return { pass: r.status === 400, actual: String(r.status) };
  });
  await check('barcode', 'live-off-control', `200 from Open Food Facts or cache for ${CONTROL_CODE}`, async () => {
    const { r, entry } = await lookup(CONTROL_CODE, 1);
    return { pass: r.status === 200 && !!entry.name, actual: `${r.status} source=${entry.source} name="${entry.name}" category=${entry.category}` };
  });
  await check('barcode', 'second-lookup', `200; source "cache" when the secret key is set`, async () => {
    const { r, entry } = await lookup(CONTROL_CODE, 2);
    const ok = r.status === 200 && (cacheWrites ? entry.source === 'cache' : true);
    return { pass: ok, actual: `${r.status} source=${entry.source}` };
  });
  let unknown: string | null = null;
  for (const code of realCodes) {
    await check('barcode', `real-${code}`, '200 (found) or 404 found:false with barcode kept — never 5xx', async () => {
      const { r, entry } = await lookup(code, 1);
      if (r.status === 404 && !unknown) unknown = code;
      const ok = (r.status === 200 && !!entry.name) || (r.status === 404 && r.body.found === false && r.body.barcode === code);
      return { pass: ok, actual: `${r.status} ${entry.source ?? ''} ${entry.name ? `"${entry.name}" ${entry.category}` : JSON.stringify(r.body)}` };
    });
  }
  const manualCode = unknown ?? realCodes[0]!;
  await check('barcode', 'manual-entry-keeps-barcode', '201 + barcode saved on the item', async () => {
    const r = await api.post('/items', { name: `${TAG} Scanned snack`, category: 'snacks', quantity: 1, unit: 'pack', zone: 'pantry', expiryDate: addDays(today, 30), expirySource: 'printed', barcode: manualCode });
    ids.scanned = r.body.id;
    return { pass: r.status === 201 && r.body.barcode === manualCode, actual: `${r.status} barcode=${r.body.barcode}` };
  });
  await check('barcode', 'rescan-finds-own-item', `200 source my_items for ${manualCode}`, async () => {
    const { r, entry } = await lookup(manualCode, 2);
    return { pass: r.status === 200 && entry.source === 'my_items' && entry.name === `${TAG} Scanned snack`, actual: `${r.status} source=${entry.source} name="${entry.name}"` };
  });

  /* ---------- cleanup ---------- */
  const all = ((await api.get('/items?status=all')).body.items ?? []).filter((i: { name: string }) => i.name.startsWith(TAG));
  for (const i of all) await api.del(`/items/${i.id}`);
  const restore = { allergies: before.allergies, diets: before.diets, timezone: before.timezone, notifyLeadDays: before.notifyLeadDays };
  await api.put('/profile', restore);
  await check('cleanup', 'test-items-removed', `0 ${TAG} items left`, async () => {
    const left = ((await api.get('/items?status=all')).body.items ?? []).filter((i: { name: string }) => i.name.startsWith(TAG));
    return { pass: left.length === 0, actual: `${left.length} left` };
  });

  const passed = checks.filter((c) => c.pass).length;
  console.log(`\nRESULT: ${passed}/${checks.length} checks passed`);
  console.log('\nBarcode lookups:');
  for (const b of barcodeLog) console.log(`  ${b.code} #${b.call}  ${b.status}  ${b.source ?? '-'}  ${b.name ?? ''}  ${b.category ?? ''}  ${b.ms} ms`);

  mkdirSync('data', { recursive: true });
  const file = `data/e2e-inventory-${memoryMode ? 'memory-' : ''}${startedAt.replace(/[:.]/g, '-')}.json`;
  writeFileSync(
    file,
    JSON.stringify(
      {
        startedAt,
        backend: memoryMode ? 'memory (smoke run, not Supabase evidence)' : 'supabase',
        supabaseProjectHost: memoryMode ? null : new URL(url).host,
        account: mask(account.email),
        today,
        timezone: dash0.timezone,
        barcodeCacheWrites: cacheWrites,
        node: process.version,
        passed,
        total: checks.length,
        checks,
        barcodeLookups: barcodeLog,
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
