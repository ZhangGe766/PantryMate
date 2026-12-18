import Anthropic from '@anthropic-ai/sdk';
import type { AiProvider, TokenUsage } from './provider.js';

export const CLAUDE_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
export type ClaudeEffort = (typeof CLAUDE_EFFORTS)[number];

type ImageMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

/** Room for adaptive thinking plus the JSON answer (recipes are the longest, ~2–3k tokens). */
const MAX_TOKENS = 8000;

/**
 * Anthropic Claude provider (ADR-036). Alternate to Gemini, chosen with AI_PROVIDER=claude.
 * Server-side only; ANTHROPIC_API_KEY never reaches the app (ADR-003 still holds).
 *
 * - Structured outputs (output_config.format json_schema) with the same model schema Gemini gets;
 *   the services still validate every answer with Zod.
 * - No temperature: current Claude models reject non-default sampling values.
 * - SDK retries are off (maxRetries 0) so timeouts, the single retry and the overload back-off are
 *   the shared ones in services/aiCall.ts, exactly as for Gemini.
 */
export class ClaudeProvider implements AiProvider {
  readonly name = 'claude' as const;
  readonly usage: TokenUsage = { calls: 0, inputTokens: 0, outputTokens: 0 };
  private client: Anthropic;

  constructor(
    apiKey: string,
    readonly model: string,
    /** undefined = send no effort (model default). */
    readonly effort: ClaudeEffort | undefined,
    client?: Anthropic,
  ) {
    this.client = client ?? new Anthropic({ apiKey, maxRetries: 0 });
  }

  recognize(image: Buffer, mimeType: string, prompt: string, jsonSchema: unknown, signal: AbortSignal) {
    return this.send(
      [
        { type: 'image', source: { type: 'base64', media_type: mimeType as ImageMediaType, data: image.toString('base64') } },
        { type: 'text', text: prompt },
      ],
      jsonSchema,
      signal,
    );
  }

  generate(prompt: string, jsonSchema: unknown, signal: AbortSignal) {
    return this.send([{ type: 'text', text: prompt }], jsonSchema, signal);
  }

  private async send(content: Anthropic.ContentBlockParam[], jsonSchema: unknown, signal: AbortSignal): Promise<string> {
    let res: Anthropic.Message;
    try {
      res = await this.client.messages.create(
        {
          model: this.model,
          max_tokens: MAX_TOKENS,
          output_config: {
            ...(this.effort ? { effort: this.effort } : {}),
            format: { type: 'json_schema', schema: jsonSchema as Record<string, unknown> },
          },
          messages: [{ role: 'user', content }],
        },
        { signal },
      );
    } catch (e) {
      // Surface our own timeout as the TimeoutError aiCall.ts recognises (not the SDK's abort error).
      if (signal.aborted) throw signal.reason ?? e;
      throw e;
    }
    this.usage.calls += 1;
    this.usage.inputTokens += res.usage.input_tokens;
    this.usage.outputTokens += res.usage.output_tokens;
    if (res.stop_reason === 'refusal') {
      throw new Error(`claude refusal (${res.stop_details?.category ?? 'no category'})`);
    }
    // A response can start with thinking blocks: read text blocks by type, not by position.
    return res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  }
}
