import type { ZodType } from 'zod';
import type { AiProvider } from '../ai/provider.js';
import type { AiLogEntry, AiLogger } from '../lib/aiLog.js';
import { AppError } from '../lib/errors.js';

export interface AiCallOptions<TStrict, TLenient> {
  kind: AiLogEntry['kind'];
  provider: AiProvider;
  log: AiLogger;
  timeoutMs: number;
  strict: ZodType<TStrict>;
  lenient: ZodType<TLenient>;
  invoke: (signal: AbortSignal) => Promise<string>;
  /** Max attempts when output is malformed (ADR: retry once). */
  maxAttempts?: number;
  countOf: (v: TLenient) => number;
}

/** Provider overload (HTTP 503 "high demand" / 429 quota), as opposed to a bad answer. */
function isOverload(error: string): boolean {
  return error.startsWith('provider_error') && /\b(503|429)\b|UNAVAILABLE|RESOURCE_EXHAUSTED/.test(error);
}

/** Strip ```json fences that some models add despite JSON mode. */
export function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(trimmed);
}

/**
 * Shared AI call wrapper: timeout, one retry on malformed output, strict vs lenient
 * Zod validation, and a log line for every call (success or failure).
 */
export async function callAi<TStrict, TLenient>(o: AiCallOptions<TStrict, TLenient>): Promise<{ value: TLenient; strictValid: boolean; latencyMs: number }> {
  const started = performance.now();
  const maxAttempts = o.maxAttempts ?? 2;
  let attempts = 0;
  let rawJsonValid = false;
  let strictValid = false;
  let lastError = 'unknown';

  while (attempts < maxAttempts) {
    attempts += 1;
    const remaining = o.timeoutMs - (performance.now() - started);
    if (remaining <= 0) break;
    let text: string;
    try {
      text = await o.invoke(AbortSignal.timeout(Math.max(1, Math.floor(remaining))));
    } catch (e) {
      const isTimeout = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
      lastError = isTimeout ? 'timeout' : `provider_error: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300);
      if (isTimeout) break;
      // Overload (HTTP 503 "high demand", 429): wait briefly before the retry instead of
      // retrying at once. 2026-12-18 recipe benchmark run 1: 28/44 calls failed with 503.
      if (attempts < maxAttempts && isOverload(lastError)) {
        const wait = Math.min(1000, (o.timeoutMs - (performance.now() - started)) / 4);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      }
      continue;
    }
    let json: unknown;
    try {
      json = extractJson(text);
      rawJsonValid = true;
    } catch {
      rawJsonValid = false;
      lastError = 'invalid_json';
      continue;
    }
    strictValid = o.strict.safeParse(json).success;
    const lenient = o.lenient.safeParse(json);
    if (lenient.success) {
      const latencyMs = Math.round(performance.now() - started);
      await o.log({
        ts: new Date().toISOString(), kind: o.kind, provider: o.provider.name, model: o.provider.model,
        latencyMs, attempts, rawJsonValid, strictSchemaValid: strictValid, usable: true, resultCount: o.countOf(lenient.data),
      });
      return { value: lenient.data, strictValid, latencyMs };
    }
    lastError = 'schema_invalid';
  }

  const latencyMs = Math.round(performance.now() - started);
  await o.log({
    ts: new Date().toISOString(), kind: o.kind, provider: o.provider.name, model: o.provider.model,
    latencyMs, attempts, rawJsonValid, strictSchemaValid: strictValid, usable: false, resultCount: 0, error: lastError,
  });
  if (lastError === 'timeout') {
    throw new AppError(504, 'AI_TIMEOUT', 'The AI service took too long. Please retry or enter items manually.');
  }
  // Overload is not a bad answer: say "busy" so the user retries later (2026-12-19 run 3: 8/13 failures were 503).
  if (isOverload(lastError)) {
    throw new AppError(503, 'AI_BUSY', 'The AI service is busy right now. Please try again in a moment or enter items manually.', { reason: lastError });
  }
  throw new AppError(502, 'AI_UNAVAILABLE', 'The AI service returned an unusable answer. Please retry or enter items manually.', { reason: lastError });
}
