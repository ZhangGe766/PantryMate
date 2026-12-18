/**
 * PoC-2: run the security checks against the REAL Supabase project.
 *
 *   cd apps/api
 *   npx tsx scripts/poc-supabase.ts
 *
 * Reads from apps/api/.env (never committed):
 *   SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY            public project values
 *   POC_USER_A_EMAIL, POC_USER_A_PASSWORD             test account A
 *   POC_USER_B_EMAIL, POC_USER_B_PASSWORD             test account B
 * The secret key is NOT needed and NOT read.
 *
 * Every check is a real network call. Results are printed and written to
 * data/poc2-<timestamp>.json (emails masked, no tokens or passwords).
 * Test data created here is deleted at the end.
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import request from 'supertest';
import { MockProvider } from '../src/ai/mockProvider.js';
import { createApp } from '../src/app.js';
import { createSupabaseVerifier } from '../src/auth/supabaseVerifier.js';
import { PHOTO_BUCKET, SupabaseRepository, supabasePhotoStore } from '../src/repo/supabase.js';

const env = (k: string) => {
  const v = process.env[k];
  if (!v) {
    console.error(`Missing ${k} in apps/api/.env — see docs/SUPABASE_SETUP_ZH.md`);
    process.exit(1);
  }
  return v;
};
const url = env('SUPABASE_URL').replace(/\/$/, '');
const publishableKey = env('SUPABASE_PUBLISHABLE_KEY');
const accounts = {
  A: { email: env('POC_USER_A_EMAIL'), password: env('POC_USER_A_PASSWORD') },
  B: { email: env('POC_USER_B_EMAIL'), password: env('POC_USER_B_PASSWORD') },
};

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
  console.log(`${c.pass ? 'PASS' : 'FAIL'}  [${group}] ${id} — expected ${expect}; got ${c.actual}`);
}
const mask = (email: string) => email.replace(/^(.).*(@.*)$/, '$1***$2');
const newClient = () => createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
const errText = (e: { message: string } | null) => (e ? `error "${e.message}"` : 'no error');

async function signIn(who: 'A' | 'B') {
  const c = newClient();
  const { data, error } = await c.auth.signInWithPassword(accounts[who]);
  if (error || !data.session) throw new Error(`Sign-in failed for account ${who}: ${error?.message ?? 'no session'}`);
  return { client: c, token: data.session.access_token, userId: data.user.id };
}

async function main() {
  console.log(`PoC-2 against ${url} at ${new Date().toISOString()}\n`);

  /* 1. Auth + JWKS */
  const jwks = (await (await fetch(`${url}/auth/v1/.well-known/jwks.json`)).json()) as { keys?: { alg?: string; kid?: string }[] };
  await check('auth', 'jwks-published', 'at least one asymmetric key (ES256/RS256)', async () => {
    const algs = (jwks.keys ?? []).map((k) => k.alg);
    return { pass: algs.some((a) => a === 'ES256' || a === 'RS256'), actual: `keys: [${algs.join(', ')}]` };
  });
  const A = await signIn('A');
  const B = await signIn('B');
  await check('auth', 'two-test-accounts-sign-in', 'two different user ids', async () => ({
    pass: A.userId !== B.userId,
    actual: `A=${mask(accounts.A.email)} B=${mask(accounts.B.email)} (distinct ids: ${A.userId !== B.userId})`,
  }));

  /* 2. API JWT middleware with the real verifier and the Supabase repository */
  const cfg = { url, publishableKey };
  const app = createApp({
    repo: new SupabaseRepository(cfg),
    verifier: createSupabaseVerifier({ supabaseUrl: url }),
    ai: new MockProvider(),
    aiLog: async () => {},
    photos: supabasePhotoStore(cfg),
  });
  const tampered = A.token.slice(0, -4) + (A.token.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  const headerOf = (t: string) => ({ Authorization: `Bearer ${t}` });

  await check('api-jwt', 'no-token', '401', async () => {
    const r = await request(app).get('/api/v1/profile');
    return { pass: r.status === 401, actual: String(r.status) };
  });
  await check('api-jwt', 'tampered-signature', '401', async () => {
    const r = await request(app).get('/api/v1/profile').set(headerOf(tampered));
    return { pass: r.status === 401, actual: String(r.status) };
  });
  await check('api-jwt', 'publishable-key-as-token', '401', async () => {
    const r = await request(app).get('/api/v1/profile').set(headerOf(publishableKey));
    return { pass: r.status === 401, actual: String(r.status) };
  });
  await check('api-jwt', 'valid-token-A', '200', async () => {
    const r = await request(app).put('/api/v1/profile').set(headerOf(A.token)).send({ displayName: 'PoC A', allergies: ['peanuts'] });
    return { pass: r.status === 200 && r.body.displayName === 'PoC A', actual: `${r.status} displayName=${r.body.displayName}` };
  });

  /* 3. CRUD through the API (RLS applies because the repository uses the user's token) */
  const item = { name: 'PoC-2 milk', category: 'dairy', quantity: 1, zone: 'fridge', expiryDate: '2027-01-05' };
  let itemId = '';
  await check('api-crud', 'A-create-item', '201', async () => {
    const r = await request(app).post('/api/v1/items').set(headerOf(A.token)).send(item);
    itemId = r.body.id ?? '';
    return { pass: r.status === 201 && !!itemId, actual: String(r.status) };
  });
  await check('api-crud', 'A-read-item', '200 + same name', async () => {
    const r = await request(app).get(`/api/v1/items/${itemId}`).set(headerOf(A.token));
    return { pass: r.status === 200 && r.body.name === item.name, actual: `${r.status} ${r.body.name}` };
  });
  await check('api-crud', 'A-update-item', '200 + quantity 2', async () => {
    const r = await request(app).patch(`/api/v1/items/${itemId}`).set(headerOf(A.token)).send({ quantity: 2 });
    return { pass: r.status === 200 && r.body.quantity === 2, actual: `${r.status} quantity=${r.body.quantity}` };
  });
  await check('api-isolation', 'B-list-does-not-contain-A-item', 'A item absent', async () => {
    const r = await request(app).get('/api/v1/items?status=all').set(headerOf(B.token));
    const ids = (r.body.items ?? []).map((i: { id: string }) => i.id);
    return { pass: r.status === 200 && !ids.includes(itemId), actual: `${r.status}, ${ids.length} items, contains A item: ${ids.includes(itemId)}` };
  });
  for (const [id, method, body] of [
    ['B-read-A-item', 'get', undefined],
    ['B-update-A-item', 'patch', { quantity: 99 }],
    ['B-delete-A-item', 'delete', undefined],
  ] as const) {
    await check('api-isolation', id, '404', async () => {
      const req = request(app)[method](`/api/v1/items/${itemId}`).set(headerOf(B.token));
      const r = await (body ? req.send(body) : req);
      return { pass: r.status === 404, actual: String(r.status) };
    });
  }
  await check('api-isolation', 'B-profile-is-not-A-profile', 'B displayName ≠ "PoC A"', async () => {
    const r = await request(app).get('/api/v1/profile').set(headerOf(B.token));
    return { pass: r.status === 200 && r.body.displayName !== 'PoC A', actual: `${r.status} displayName="${r.body.displayName}"` };
  });

  /* 4. RLS directly in the database (bypassing our API: what an attacker with the public key could try) */
  await check('rls-direct', 'B-select-A-item', '0 rows', async () => {
    const { data, error } = await B.client.from('inventory_items').select('id').eq('id', itemId);
    return { pass: !error && data?.length === 0, actual: error ? errText(error) : `${data?.length} rows` };
  });
  await check('rls-direct', 'B-update-A-item', '0 rows changed', async () => {
    const { data, error } = await B.client.from('inventory_items').update({ name: 'hacked' }).eq('id', itemId).select('id');
    return { pass: !error && data?.length === 0, actual: error ? errText(error) : `${data?.length} rows` };
  });
  await check('rls-direct', 'B-delete-A-item', '0 rows deleted', async () => {
    const { data, error } = await B.client.from('inventory_items').delete().eq('id', itemId).select('id');
    return { pass: !error && data?.length === 0, actual: error ? errText(error) : `${data?.length} rows` };
  });
  await check('rls-direct', 'B-insert-row-owned-by-A', 'RLS error', async () => {
    const { error } = await B.client
      .from('inventory_items')
      .insert({ user_id: A.userId, name: 'x', category: 'dairy', quantity: 1, zone: 'fridge', expiry_date: '2027-01-05' });
    return { pass: !!error, actual: errText(error) };
  });
  await check('rls-direct', 'B-select-A-profile', '0 rows', async () => {
    const { data, error } = await B.client.from('profiles').select('user_id').eq('user_id', A.userId);
    return { pass: !error && data?.length === 0, actual: error ? errText(error) : `${data?.length} rows` };
  });
  await check('rls-direct', 'B-write-barcode-cache', 'error (read-only for users)', async () => {
    const { error } = await B.client.from('barcode_cache').insert({ barcode: '00000000', name: 'x', category: 'other' });
    return { pass: !!error, actual: errText(error) };
  });
  await check('rls-direct', 'anon-select-items', 'error or 0 rows', async () => {
    const { data, error } = await newClient().from('inventory_items').select('id');
    return { pass: !!error || data?.length === 0, actual: error ? errText(error) : `${data?.length} rows` };
  });
  await check('rls-direct', 'A-item-unchanged-after-B-attempts', 'name + quantity unchanged', async () => {
    const { data, error } = await A.client.from('inventory_items').select('name,quantity').eq('id', itemId).single();
    return { pass: !error && data?.name === item.name && Number(data?.quantity) === 2, actual: error ? errText(error) : JSON.stringify(data) };
  });

  /* 5. Storage: private bucket, own folder only */
  const jpeg = await sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 200, g: 120, b: 60 } } }).jpeg({ quality: 80 }).toBuffer();
  const pathA = `${A.userId}/poc2-${Date.now()}.jpg`;
  await check('storage', 'A-upload-jpeg-own-folder', 'ok', async () => {
    const { error } = await A.client.storage.from(PHOTO_BUCKET).upload(pathA, jpeg, { contentType: 'image/jpeg' });
    return { pass: !error, actual: error ? errText(error) : `ok (${jpeg.length} bytes)` };
  });
  await check('storage', 'A-download-own', 'same bytes', async () => {
    const { data, error } = await A.client.storage.from(PHOTO_BUCKET).download(pathA);
    const n = data ? (await data.arrayBuffer()).byteLength : 0;
    return { pass: !error && n === jpeg.length, actual: error ? errText(error) : `${n} bytes` };
  });
  await check('storage', 'B-download-A-photo', 'error', async () => {
    const { data, error } = await B.client.storage.from(PHOTO_BUCKET).download(pathA);
    return { pass: !!error && !data, actual: errText(error) };
  });
  await check('storage', 'B-upload-into-A-folder', 'error', async () => {
    const { error } = await B.client.storage.from(PHOTO_BUCKET).upload(`${A.userId}/evil-${Date.now()}.jpg`, jpeg, { contentType: 'image/jpeg' });
    return { pass: !!error, actual: errText(error) };
  });
  await check('storage', 'anon-download-A-photo', 'error', async () => {
    const { error } = await newClient().storage.from(PHOTO_BUCKET).download(pathA);
    return { pass: !!error, actual: errText(error) };
  });
  await check('storage', 'public-url-not-readable', 'HTTP 4xx', async () => {
    const r = await fetch(`${url}/storage/v1/object/public/${PHOTO_BUCKET}/${pathA}`);
    return { pass: r.status >= 400 && r.status < 500, actual: `HTTP ${r.status}` };
  });
  await check('storage', 'api-recognition-stores-photo', 'photoPath under A folder', async () => {
    const r = await request(app).post('/api/v1/recognitions').set(headerOf(A.token)).attach('photo', jpeg, { filename: 'p.jpg', contentType: 'image/jpeg' });
    const p: string | null = r.body.photoPath ?? null;
    if (p) await A.client.storage.from(PHOTO_BUCKET).remove([p]);
    return { pass: r.status === 200 && !!p && p.startsWith(`${A.userId}/`), actual: `${r.status} photoPath=${p ? '<A id>/' + p.split('/')[1] : null}` };
  });

  /* cleanup */
  await A.client.storage.from(PHOTO_BUCKET).remove([pathA]);
  await A.client.from('inventory_items').delete().eq('id', itemId);

  const passed = checks.filter((c) => c.pass).length;
  const summary = { ranAt: new Date().toISOString(), project: url.replace(/^https:\/\/([^.]{4})[^.]*/, 'https://$1****'), node: process.version, passed, total: checks.length, checks };
  mkdirSync('data', { recursive: true });
  const file = `data/poc2-${summary.ranAt.replace(/[:.]/g, '-')}.json`;
  writeFileSync(file, JSON.stringify(summary, null, 2));
  console.log(`\n${passed}/${checks.length} checks passed. Raw results: apps/api/${file}`);
  process.exit(passed === checks.length ? 0 : 1);
}

main().catch((e) => {
  console.error('PoC-2 script stopped:', (e as Error).message);
  process.exit(2);
});
