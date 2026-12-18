import type { PhotoStore } from '../src/services/recognition.js';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import type { AiProvider } from '../src/ai/provider.js';
import { devVerifier } from '../src/auth/index.js';
import type { AiLogEntry } from '../src/lib/aiLog.js';
import { MemoryRepository } from '../src/repo/memory.js';
import type { FetchLike } from '../src/services/barcode.js';

export const AUTH = { Authorization: 'Bearer dev.user_a' };
export const AUTH_B = { Authorization: 'Bearer dev.user_b' };

/** Fake provider for tests: returns whatever text the test supplies (TEST DOUBLE, not real AI). */
export class FakeProvider implements AiProvider {
  readonly name = 'mock' as const;
  readonly model = 'fake';
  public prompts: string[] = [];
  constructor(public responses: (string | Error | 'hang')[]) {}
  private next(signal: AbortSignal): Promise<string> {
    const r = this.responses.length > 1 ? this.responses.shift()! : this.responses[0]!;
    if (r === 'hang') {
      return new Promise((_res, rej) => signal.addEventListener('abort', () => rej(signal.reason)));
    }
    return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
  }
  recognize(_i: Buffer, _m: string, prompt: string, _s: unknown, signal: AbortSignal) {
    this.prompts.push(prompt);
    return this.next(signal);
  }
  generate(prompt: string, _s: unknown, signal: AbortSignal) {
    this.prompts.push(prompt);
    return this.next(signal);
  }
}

export function makeApp(opts: { ai?: AiProvider; fetchFn?: FetchLike; now?: Date; aiTimeoutMs?: number; rate?: number; photos?: PhotoStore } = {}) {
  const repo = new MemoryRepository();
  const logs: AiLogEntry[] = [];
  const ai = opts.ai ?? new FakeProvider(['{"items":[]}']);
  const app = createApp({
    repo,
    verifier: devVerifier,
    ai,
    fetchFn: opts.fetchFn ?? (async () => new Response('{}', { status: 500 })),
    aiLog: async (e) => {
      logs.push(e);
    },
    now: () => opts.now ?? new Date('2026-12-18T05:00:00Z'),
    aiTimeoutMs: opts.aiTimeoutMs ?? 2000,
    aiRateLimitPerMinute: opts.rate ?? 100,
    photos: opts.photos,
  });
  return { app, repo, logs, ai };
}

export async function jpeg(width = 2000, height = 1500): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 60, b: 40 } } }).jpeg({ quality: 95 }).toBuffer();
}

export const item = (over: Record<string, unknown> = {}) => ({
  name: 'Milk',
  category: 'dairy',
  quantity: 1,
  unit: 'L',
  zone: 'fridge',
  expiryDate: '2026-12-20',
  ...over,
});
