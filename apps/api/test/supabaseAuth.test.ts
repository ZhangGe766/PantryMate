import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { MockProvider } from '../src/ai/mockProvider.js';
import { createApp } from '../src/app.js';
import { createSupabaseVerifier } from '../src/auth/supabaseVerifier.js';
import { MemoryRepository } from '../src/repo/memory.js';

/**
 * PoC-2 / NFR-SEC: the Supabase verifier and the 401 contract.
 * These tests use a locally generated ES256 key pair standing in for the project's JWKS,
 * so they run offline in CI. The same verifier is exercised against the real Supabase
 * project by scripts/poc-supabase.ts.
 */
const URL_ = 'https://testproj.supabase.co';
const ISS = `${URL_}/auth/v1`;
const USER = '11111111-2222-4333-8444-555555555555';

let goodKey: CryptoKey;
let otherKey: CryptoKey;
let jwks: { keys: JWK[] };

beforeAll(async () => {
  const good = await generateKeyPair('ES256');
  const other = await generateKeyPair('ES256');
  goodKey = good.privateKey;
  otherKey = other.privateKey;
  jwks = { keys: [{ ...(await exportJWK(good.publicKey)), kid: 'k1', alg: 'ES256', use: 'sig' }] };
});

function token(opts: { key?: CryptoKey; kid?: string; iss?: string; aud?: string; role?: string; sub?: string | null; exp?: number } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const jwt = new SignJWT({ role: opts.role ?? 'authenticated' })
    .setProtectedHeader({ alg: 'ES256', kid: opts.kid ?? 'k1' })
    .setIssuer(opts.iss ?? ISS)
    .setAudience(opts.aud ?? 'authenticated')
    .setIssuedAt(now - 60)
    .setExpirationTime(opts.exp ?? now + 3600);
  if (opts.sub !== null) jwt.setSubject(opts.sub ?? USER);
  return jwt.sign(opts.key ?? goodKey);
}

const verifier = () => createSupabaseVerifier({ supabaseUrl: URL_ + '/', keys: createLocalJWKSet(jwks) });

describe('createSupabaseVerifier', () => {
  it('accepts a valid user token and returns sub as userId', async () => {
    expect(await verifier().verify(await token())).toEqual({ userId: USER });
  });
  it.each([
    ['signed with another key (forged)', () => token({ key: otherKey })],
    ['unknown key id', () => token({ kid: 'nope' })],
    ['expired', () => token({ exp: Math.floor(Date.now() / 1000) - 120 })],
    ['other Supabase project (issuer)', () => token({ iss: 'https://evil.supabase.co/auth/v1' })],
    ['wrong audience', () => token({ aud: 'anon' })],
    ['anon role', () => token({ role: 'anon' })],
    ['no subject', () => token({ sub: null })],
  ])('rejects a token that is %s', async (_label, make) => {
    expect(await verifier().verify(await make())).toBeNull();
  });
  it('rejects garbage and HS256 tokens', async () => {
    expect(await verifier().verify('not.a.jwt')).toBeNull();
    const hs = await new SignJWT({ role: 'authenticated' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(ISS)
      .setAudience('authenticated')
      .setSubject(USER)
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('a-shared-secret-that-is-long-enough!!'));
    expect(await verifier().verify(hs)).toBeNull();
  });
});

describe('API 401 contract with the Supabase verifier', () => {
  const app = () =>
    createApp({ repo: new MemoryRepository(), verifier: verifier(), ai: new MockProvider(), aiLog: async () => {} });

  it('401 without a token, with a forged token, and with an expired token', async () => {
    const a = app();
    for (const auth of [undefined, `Bearer ${await token({ key: otherKey })}`, `Bearer ${await token({ exp: 1 })}`, 'Basic abc']) {
      const req = request(a).get('/api/v1/profile');
      const res = await (auth ? req.set('Authorization', auth) : req);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
  });
  it('200 with a valid token; data is scoped to the token subject', async () => {
    const a = app();
    const t = await token();
    const put = await request(a).put('/api/v1/profile').set('Authorization', `Bearer ${t}`).send({ displayName: 'A' });
    expect(put.status).toBe(200);
    const other = await token({ sub: '99999999-2222-4333-8444-555555555555' });
    const res = await request(a).get('/api/v1/profile').set('Authorization', `Bearer ${other}`);
    expect(res.status).toBe(200);
    expect(res.body.displayName).toBe('');
  });
});
