import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MockProvider } from '../src/ai/mockProvider.js';
import { loadEnv } from '../src/config.js';
import { fileAiLogger } from '../src/lib/aiLog.js';
import { MemoryRepository } from '../src/repo/memory.js';
import { extractJson } from '../src/services/aiCall.js';
import { buildRecipePrompt, sameIngredient } from '../src/services/recipes.js';
import { ProfileSchema } from '../src/schemas/index.js';

describe('config', () => {
  it('defaults to mock AI + dev auth', () => {
    expect(loadEnv({})).toMatchObject({ AI_PROVIDER: 'mock', AUTH_MODE: 'dev', PORT: 4000 });
  });
  it('refuses unsafe combinations', () => {
    expect(() => loadEnv({ AI_PROVIDER: 'gemini' })).toThrow(/GEMINI_API_KEY/);
    expect(() => loadEnv({ NODE_ENV: 'production', AUTH_MODE: 'dev' })).toThrow(/not allowed/);
    expect(() => loadEnv({ AUTH_MODE: 'supabase' })).toThrow(/SUPABASE_URL/);
    expect(() => loadEnv({ AUTH_MODE: 'supabase', DATA_BACKEND: 'supabase', SUPABASE_URL: 'https://x.supabase.co' })).toThrow(
      /PUBLISHABLE_KEY/,
    );
    expect(() =>
      loadEnv({ DATA_BACKEND: 'supabase', SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' }),
    ).toThrow(/AUTH_MODE=supabase/);
  });
  it('accepts a full Supabase configuration (secret key optional)', () => {
    const env = loadEnv({
      AUTH_MODE: 'supabase',
      DATA_BACKEND: 'supabase',
      SUPABASE_URL: 'https://x.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
    });
    expect(env).toMatchObject({ AUTH_MODE: 'supabase', DATA_BACKEND: 'supabase' });
  });
});

describe('helpers', () => {
  it('extractJson strips code fences', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(() => extractJson('nope')).toThrow();
  });
  it('sameIngredient tolerates plural/case', () => {
    expect(sameIngredient('Tomatoes', 'tomato')).toBe(true);
    expect(sameIngredient('cherry tomatoes', 'tomato')).toBe(true);
    expect(sameIngredient('milk', 'egg')).toBe(false);
  });
  it('prompt marks today-expiring items and lists "none" without constraints', () => {
    const p = buildRecipePrompt([{ name: 'milk', daysLeft: 0, expiring: true }, { name: 'egg', daysLeft: null, expiring: false }], ProfileSchema.parse({}), 2);
    expect(p).toMatch(/- milk \(EXPIRING TODAY\)/);
    expect(p).toMatch(/- egg \(on hand\)/);
    expect(p).toMatch(/HARD constraints[^\n]*\n- none/);
  });
});

describe('persistence + logging', () => {
  it('MemoryRepository persists to a JSON file', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'pm-')), 'db.json');
    const a = new MemoryRepository(file);
    await a.saveProfile('u1', ProfileSchema.parse({ displayName: 'Z' }));
    await a.putBarcode({ barcode: '96385074', name: 'x', category: 'other', source: 'openfoodfacts', fetchedAt: 'now' });
    const b = new MemoryRepository(file);
    expect((await b.getProfile('u1'))?.displayName).toBe('Z');
    expect(await b.getBarcode('96385074')).not.toBeNull();
    expect(await b.updateItem('u1', 'missing', {})).toBeNull();
  });
  it('fileAiLogger appends JSON lines', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'pm-')), 'sub', 'log.jsonl');
    const log = fileAiLogger(file);
    await log({ ts: 't', kind: 'recipes', provider: 'mock', model: 'm', latencyMs: 1, attempts: 1, rawJsonValid: true, strictSchemaValid: true, usable: true, resultCount: 1 });
    expect(readFileSync(file, 'utf8').trim().split('\n')).toHaveLength(1);
    await fileAiLogger(undefined)({} as never);
  });
  it('mock provider output is labelled and parseable', async () => {
    const m = new MockProvider();
    expect(JSON.parse(await m.recognize()).items.length).toBeGreaterThan(0);
    expect(JSON.parse(await m.generate('- egg (on hand)')).recipes[0].title).toMatch(/^Demo/);
  });
});
