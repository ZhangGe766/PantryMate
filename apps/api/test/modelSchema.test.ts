import { describe, expect, it } from 'vitest';
import { thinkingConfigFromEnv } from '../src/ai/geminiProvider.js';
import { toModelSchema } from '../src/ai/modelSchema.js';
import { AiRecipeResponseSchema } from '../src/schemas/index.js';

describe('toModelSchema (ADR-025)', () => {
  it('removes size limits but keeps structure and required fields', () => {
    const s = JSON.stringify(toModelSchema(AiRecipeResponseSchema));
    for (const k of ['maxLength', 'minLength', 'maxItems', 'minItems', '"minimum"', '"maximum"', '$schema']) expect(s).not.toContain(k);
    expect(s).toContain('"required":["recipes"]');
    expect(s).toContain('"steps"');
    expect(s).toContain('"additionalProperties":false');
  });
});

describe('thinkingConfigFromEnv', () => {
  it('sends nothing by default or for unknown values', () => {
    expect(thinkingConfigFromEnv(undefined)).toBeUndefined();
    expect(thinkingConfigFromEnv('default')).toBeUndefined();
    expect(thinkingConfigFromEnv('nonsense')).toBeUndefined();
  });
  it('accepts a known level case-insensitively', () => {
    expect(thinkingConfigFromEnv('low')).toEqual({ thinkingLevel: 'LOW' });
  });
});
