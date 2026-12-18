import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { ClaudeProvider } from '../src/ai/claudeProvider.js';
import { createProvider, providerFromArgs } from '../src/ai/factory.js';
import { GeminiProvider } from '../src/ai/geminiProvider.js';
import { MockProvider } from '../src/ai/mockProvider.js';
import { loadEnv } from '../src/config.js';
import type { AiLogEntry } from '../src/lib/aiLog.js';
import { isOverload } from '../src/services/aiCall.js';
import { RecognitionService } from '../src/services/recognition.js';
import { jpeg } from './helpers.js';

// Every HTTP answer below is a TEST DOUBLE served through the SDK's `fetch` option, so the real
// @anthropic-ai/sdk request and error code runs. None of it is real Claude output or evidence.

type Call = { url: string; body: Record<string, unknown> };

function fakeFetch(responses: Array<{ status: number; body: unknown } | 'hang'>) {
  const calls: Call[] = [];
  const fetch = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    const next = responses.shift() ?? 'hang';
    if (next === 'hang') {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal!.reason ?? new DOMException('aborted', 'AbortError')));
      });
    }
    return new Response(JSON.stringify(next.body), { status: next.status, headers: { 'content-type': 'application/json' } });
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls };
}

const message = (text: string, over: Record<string, unknown> = {}) => ({
  id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-haiku-5-5',
  content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'text', text }],
  stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 120, output_tokens: 40 },
  ...over,
});
const overloaded = { status: 529, body: { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } } };

function provider(responses: Parameters<typeof fakeFetch>[0], opts: { effort?: 'low' } = { effort: 'low' }) {
  const f = fakeFetch(responses);
  const client = new Anthropic({ apiKey: 'test-key', maxRetries: 0, fetch: f.fetch });
  return { p: new ClaudeProvider('test-key', 'claude-haiku-5-5', opts.effort, client), calls: f.calls };
}

describe('ClaudeProvider (ADR-036)', () => {
  it('sends the image, prompt, JSON schema and effort; returns only the text blocks', async () => {
    const { p, calls } = provider([{ status: 200, body: message('{"items":[]}') }]);
    const schema = { type: 'object', properties: { items: { type: 'array' } }, required: ['items'], additionalProperties: false };
    const text = await p.recognize(Buffer.from('img'), 'image/jpeg', 'List foods', schema, AbortSignal.timeout(5000));
    expect(text).toBe('{"items":[]}');
    const body = calls[0]!.body as any;
    expect(calls[0]!.url).toMatch(/\/v1\/messages$/);
    expect(body.model).toBe('claude-haiku-5-5');
    expect(body.output_config).toEqual({ effort: 'low', format: { type: 'json_schema', schema } });
    expect(body.messages[0].content[0]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.from('img').toString('base64') } });
    expect(body.messages[0].content[1]).toEqual({ type: 'text', text: 'List foods' });
    expect(body).not.toHaveProperty('temperature');
    expect(p.usage).toEqual({ calls: 1, inputTokens: 120, outputTokens: 40 });
  });

  it('omits effort when set to the model default', async () => {
    const { p, calls } = provider([{ status: 200, body: message('{"recipes":[]}') }], {});
    await p.generate('Suggest recipes', { type: 'object' }, AbortSignal.timeout(5000));
    expect((calls[0]!.body as any).output_config).toEqual({ format: { type: 'json_schema', schema: { type: 'object' } } });
  });

  it('turns a refusal into an error instead of returning partial output', async () => {
    const { p } = provider([{ status: 200, body: message('', { stop_reason: 'refusal', stop_details: { type: 'refusal', category: 'cyber', explanation: null } }) }]);
    await expect(p.generate('x', {}, AbortSignal.timeout(5000))).rejects.toThrow(/refusal \(cyber\)/);
  });

  it('reports our own timeout as a TimeoutError (the name aiCall.ts checks)', async () => {
    const { p } = provider(['hang']);
    const err = await p.generate('x', {}, AbortSignal.timeout(30)).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).name).toBe('TimeoutError');
  });

  it('an SDK overload error (529) is recognised as overload', async () => {
    const { p } = provider([overloaded]);
    const err = (await p.generate('x', {}, AbortSignal.timeout(5000)).catch((e: Error) => e)) as Error;
    expect(isOverload(err.message)).toBe(true);
    expect(isOverload('400 invalid_request_error')).toBe(false);
  });

  it('runs through the shared AI pipeline: 529 → back-off → retry → Zod-validated result, logged as claude', async () => {
    const answer = JSON.stringify({ items: [{ name: 'tomato', category: 'vegetables', confidence: 0.9 }] });
    const { p, calls } = provider([overloaded, { status: 200, body: message(answer) }]);
    const logs: AiLogEntry[] = [];
    const service = new RecognitionService(p, async (e) => void logs.push(e), 5000);
    const r = await service.recognize('u1', await jpeg());
    expect(calls).toHaveLength(2);
    expect(r.items.map((i) => i.name)).toEqual(['tomato']);
    expect(r).toMatchObject({ source: 'claude', model: 'claude-haiku-5-5', strictValid: true });
    expect(logs[0]).toMatchObject({ provider: 'claude', attempts: 2, usable: true });
  });

  it('a hung request ends as AI_TIMEOUT (504) like Gemini', async () => {
    const { p } = provider(['hang']);
    const service = new RecognitionService(p, async () => {}, 100);
    await expect(service.recognize('u1', await jpeg())).rejects.toMatchObject({ status: 504, code: 'AI_TIMEOUT' });
  });
});

describe('provider selection', () => {
  it('config accepts AI_PROVIDER=claude only with a key; defaults to Haiku and low effort', () => {
    expect(() => loadEnv({ AI_PROVIDER: 'claude' })).toThrow(/ANTHROPIC_API_KEY/);
    expect(loadEnv({ AI_PROVIDER: 'claude', ANTHROPIC_API_KEY: 'k' })).toMatchObject({ CLAUDE_MODEL: 'claude-haiku-5-5', CLAUDE_EFFORT: 'low' });
    expect(() => loadEnv({ AI_PROVIDER: 'claude', ANTHROPIC_API_KEY: 'k', CLAUDE_EFFORT: 'turbo' })).toThrow();
  });

  it('createProvider builds each provider', () => {
    expect(createProvider({ AI_PROVIDER: 'mock' })).toBeInstanceOf(MockProvider);
    expect(createProvider({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'g' })).toBeInstanceOf(GeminiProvider);
    const c = createProvider({ AI_PROVIDER: 'claude', ANTHROPIC_API_KEY: 'k', CLAUDE_MODEL: 'claude-sonnet-5-5', CLAUDE_EFFORT: 'default' });
    expect(c).toBeInstanceOf(ClaudeProvider);
    expect(c.model).toBe('claude-sonnet-5-5');
    expect((c as ClaudeProvider).effort).toBeUndefined();
    expect(() => createProvider({ AI_PROVIDER: 'claude' })).toThrow(/ANTHROPIC_API_KEY/);
  });

  it('benchmark flags pick the provider and model; Gemini stays the default', () => {
    const env = { GEMINI_API_KEY: 'g', ANTHROPIC_API_KEY: 'k' };
    expect(providerFromArgs([], env).name).toBe('gemini');
    const c = providerFromArgs(['dir', '--provider', 'claude', '--model', 'claude-sonnet-5-5'], env);
    expect([c.name, c.model]).toEqual(['claude', 'claude-sonnet-5-5']);
    expect(providerFromArgs(['--provider', 'claude'], env).model).toBe('claude-haiku-5-5');
    expect(() => providerFromArgs(['--provider', 'openai'], env)).toThrow(/--provider/);
    expect(() => providerFromArgs(['--provider', 'claude'], { ...env, CLAUDE_EFFORT: 'turbo' })).toThrow(/CLAUDE_EFFORT/);
  });
});
