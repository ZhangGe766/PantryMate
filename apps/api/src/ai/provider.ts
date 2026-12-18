/**
 * AI provider boundary. The backend is the only place that talks to Gemini
 * (ADR-003). Providers return the model's *raw text*; parsing and Zod validation
 * happen in the services so that malformed output is measured and handled the
 * same way for every provider.
 */
export interface AiProvider {
  readonly name: 'gemini' | 'mock';
  readonly model: string;
  recognize(image: Buffer, mimeType: string, prompt: string, jsonSchema: unknown, signal: AbortSignal): Promise<string>;
  generate(prompt: string, jsonSchema: unknown, signal: AbortSignal): Promise<string>;
}
