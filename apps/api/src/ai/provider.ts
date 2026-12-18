export type AiProviderName = 'gemini' | 'claude' | 'mock';

/**
 * AI provider boundary. The backend is the only place that talks to the AI services
 * (ADR-003); Gemini is primary, Claude an alternate chosen with AI_PROVIDER (ADR-036). Providers return the model's *raw text*; parsing and Zod validation
 * happen in the services so that malformed output is measured and handled the
 * same way for every provider.
 */
export interface AiProvider {
  readonly name: AiProviderName;
  readonly model: string;
  /** Token totals for successful calls since start (benchmarks report cost from this). */
  readonly usage?: TokenUsage;
  recognize(image: Buffer, mimeType: string, prompt: string, jsonSchema: unknown, signal: AbortSignal): Promise<string>;
  generate(prompt: string, jsonSchema: unknown, signal: AbortSignal): Promise<string>;
}

export interface TokenUsage {
  calls: number;
  inputTokens: number;
  outputTokens: number;
}
