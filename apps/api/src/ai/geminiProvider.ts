import { GoogleGenAI } from '@google/genai';
import type { AiProvider } from './provider.js';

/** Real Google Gemini provider (server-side only; the key never reaches the app). */
export class GeminiProvider implements AiProvider {
  readonly name = 'gemini' as const;
  private client: GoogleGenAI;

  constructor(apiKey: string, readonly model: string) {
    this.client = new GoogleGenAI({ apiKey });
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
      config: { responseMimeType: 'application/json', responseJsonSchema: jsonSchema, temperature: 0.1, abortSignal: signal },
    });
    return res.text ?? '';
  }

  async generate(prompt: string, jsonSchema: unknown, signal: AbortSignal) {
    const res = await this.client.models.generateContent({
      model: this.model,
      contents: prompt,
      config: { responseMimeType: 'application/json', responseJsonSchema: jsonSchema, temperature: 0.4, abortSignal: signal },
    });
    return res.text ?? '';
  }
}
