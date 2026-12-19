import type { AiProviderName } from '../ai/provider.js';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

/**
 * One line per AI call (JSON Lines). Used by the evaluation scripts to compute
 * real latency and validity figures. Failures are logged too — never dropped.
 */
export interface AiLogEntry {
  ts: string;
  kind: 'recognition' | 'recipes';
  provider: AiProviderName;
  model: string;
  latencyMs: number;
  attempts: number;
  /** Raw model text parsed as JSON. */
  rawJsonValid: boolean;
  /** Raw JSON passed the strict Zod schema with no repair. */
  strictSchemaValid: boolean;
  /** A usable result was returned to the user (after lenient parsing / rule checks). */
  usable: boolean;
  resultCount: number;
  error?: string;
}

export type AiLogger = (entry: AiLogEntry) => Promise<void>;

export function fileAiLogger(path: string | undefined): AiLogger {
  if (!path) return async () => {};
  return async (entry) => {
    try {
      await mkdir(dirname(path), { recursive: true });
      await appendFile(path, JSON.stringify(entry) + '\n');
    } catch (e) {
      console.warn('AI log write failed', e);
    }
  };
}
