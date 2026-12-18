import { toModelSchema } from '../ai/modelSchema.js';
import sharp from 'sharp';
import { z } from 'zod';
import type { AiProvider } from '../ai/provider.js';
import { CATEGORIES } from '../domain/constants.js';
import type { AiLogger } from '../lib/aiLog.js';
import { AppError } from '../lib/errors.js';
import { RecognitionLenientSchema, RecognitionStrictSchema } from '../schemas/index.js';
import { callAi } from './aiCall.js';

/** Where uploaded photos are stored (Supabase Storage once provided; none in dev). */
export interface PhotoStore {
  put(userId: string, jpeg: Buffer): Promise<string | null>;
  /** Remove a photo stored by put(); used when recognition fails so no orphan is left. */
  remove?(path: string): Promise<void>;
}
export const noPhotoStore: PhotoStore = { put: async () => null };

export const RECOGNITION_PROMPT = `You are helping a user log groceries into a kitchen inventory app.
List each distinct food ingredient or food product visible in the photo.
Rules:
- Return a short common English name in singular form (e.g. "tomato", "chicken breast", "milk").
- Choose the category from exactly this list: ${CATEGORIES.join(', ')}.
- Include a confidence between 0 and 1.
- Do NOT judge freshness, spoilage, safety or expiry dates. Only identify what the item is.
- Ignore non-food objects. If no food is visible, return {"items": []}.
Respond with JSON only: {"items":[{"name":string,"category":string,"confidence":number}]}`;

const RESPONSE_SCHEMA = toModelSchema(RecognitionStrictSchema);

/** Normalise any upload to an upright JPEG ≤ 1024 px on the long side (FR-F5-02). */
export async function normaliseImage(input: Buffer): Promise<Buffer> {
  try {
    return await sharp(input).rotate().resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
  } catch {
    throw new AppError(400, 'INVALID_IMAGE', 'The uploaded file is not a readable image');
  }
}

export class RecognitionService {
  constructor(
    private provider: AiProvider,
    private log: AiLogger,
    private timeoutMs: number,
    private photos: PhotoStore = noPhotoStore,
  ) {}

  async recognize(userId: string, upload: Buffer) {
    const jpeg = await normaliseImage(upload);
    // Upload to Storage while the model runs instead of before it: the upload is not needed for
    // recognition, and doing it first added its time to every request (e2e:recognition, 2026-12-18).
    const stored = this.photos.put(userId, jpeg).catch(() => null);
    let result;
    try {
      result = await callAi({
        kind: 'recognition',
        provider: this.provider,
        log: this.log,
        timeoutMs: this.timeoutMs,
        strict: RecognitionStrictSchema,
        lenient: RecognitionLenientSchema,
        countOf: (v) => v.items.length,
        invoke: (signal) => this.provider.recognize(jpeg, 'image/jpeg', RECOGNITION_PROMPT, RESPONSE_SCHEMA, signal),
      });
    } catch (e) {
      // A failed recognition returns no photo path to the client, so nothing could ever clean the
      // photo up later: delete it now (2026-12-18 real run left one orphan per timeout).
      const path = await stored;
      if (path && this.photos.remove) await this.photos.remove(path).catch(() => undefined);
      throw e;
    }
    const photoPath = await stored;
    const { value, strictValid, latencyMs } = result;
    // de-duplicate by name, keep highest confidence
    const byName = new Map<string, (typeof value.items)[number]>();
    for (const it of value.items) {
      const key = it.name.toLowerCase();
      const prev = byName.get(key);
      if (!prev || (it.confidence ?? 0) > (prev.confidence ?? 0)) byName.set(key, { ...it, name: it.name.toLowerCase() });
    }
    return {
      items: [...byName.values()],
      source: this.provider.name,
      model: this.provider.model,
      latencyMs,
      strictValid,
      imageBytes: jpeg.length,
      photoPath,
      /** The user must review every item before it is saved (HITL, FR-F5-05). */
      requiresConfirmation: true as const,
    };
  }
}
