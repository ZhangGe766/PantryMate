import { z, type ZodType } from 'zod';

const SIZE_KEYS = new Set(['minLength', 'maxLength', 'minItems', 'maxItems', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', '$schema']);

function strip(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(strip);
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).filter(([k]) => !SIZE_KEYS.has(k)).map(([k, v]) => [k, strip(v)]));
  }
  return node;
}

/**
 * JSON schema sent to the model for structured output.
 * Size limits are removed because they make Gemini's constrained decoding reject the request
 * ("schema produces a constraint that has too many states", gemini-3.5-flash-lite, PoC-4,
 * 2026-12-18). The full Zod schema still validates every response on the server.
 */
export function toModelSchema(schema: ZodType): unknown {
  return strip(z.toJSONSchema(schema));
}
