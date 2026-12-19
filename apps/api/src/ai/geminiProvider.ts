import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { AiProvider, TokenUsage } from './provider.js';

const LEVELS = new Set<string>(Object.values(ThinkingLevel));

/**
 * Optional thinking level sent to Gemini: GEMINI_THINKING_LEVEL=MINIMAL|LOW|MEDIUM|HIGH.
 * Unset (or "default") sends nothing, so the model's own default applies.
 */
export function thinkingConfigFromEnv(value = process.env.GEMINI_THINKING_LEVEL): { thinkingLevel: ThinkingLevel } | undefined {
  const v = (value ?? 'DEFAULT').trim().toUpperCase();
  if (v === 'DEFAULT' || !LEVELS.has(v)) return undefined;
  return { thinkingLevel: v as ThinkingLevel };
}

/** Real Google Gemini provider (server-side only; the key never reaches the app). */
export class GeminiProvider implements AiProvider {
  readonly name = 'gemini' as const;
  readonly usage: TokenUsage = { calls: 0, inputTokens: 0, outputTokens: 0 };
  private client: GoogleGenAI;
  private thinkingConfig = thinkingConfigFromEnv();

  constructor(apiKey: string, readonly model: string) {
    this.client = new GoogleGenAI({ apiKey });
  }

  private count(u: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number } | undefined) {
    this.usage.calls += 1;
    this.usage.inputTokens += u?.promptTokenCount ?? 0;
    this.usage.outputTokens += (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0);
  }

  async recognize(image: Buffer, mimeType: string, prompt: string, jsonSchema: unknown, signal: AbortSignal) {
    const res = await this.client.models.generateContent({
      model: this.model,
      contents: [
        {
          role: 'user',
          parts: [{ inlineData: { mimeType, data: image.toString('base64') } }, { text: prompt }],
        },
      ],
      config: { responseMimeType: 'application/json', responseJsonSchema: jsonSchema, temperature: 0.1, abortSignal: signal, thinkingConfig: this.thinkingConfig },
    });
    this.count(res.usageMetadata);
    return res.text ?? '';
  }

  async generate(prompt: string, jsonSchema: unknown, signal: AbortSignal) {
    const res = await this.client.models.generateContent({
      model: this.model,
      contents: prompt,
      config: { responseMimeType: 'application/json', responseJsonSchema: jsonSchema, temperature: 0.4, abortSignal: signal, thinkingConfig: this.thinkingConfig },
    });
    this.count(res.usageMetadata);
    return res.text ?? '';
  }
}
