import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().default(4000),
  AUTH_MODE: z.enum(['dev', 'external']).default('dev'),
  AI_PROVIDER: z.enum(['gemini', 'mock']).default('mock'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).default(15000),
  DATA_FILE: z.string().optional(),
  AI_LOG_FILE: z.string().optional(),
  OFF_USER_AGENT: z.string().default('PantryMate/0.1 (university senior project)'),
  OFF_BASE_URL: z.string().url().default('https://world.openfoodfacts.org'),
  CORS_ORIGIN: z.string().optional(),
});
export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const env = EnvSchema.parse(source);
  if (env.AI_PROVIDER === 'gemini' && !env.GEMINI_API_KEY) {
    throw new Error('AI_PROVIDER=gemini requires GEMINI_API_KEY');
  }
  if (env.NODE_ENV === 'production' && env.AUTH_MODE === 'dev') {
    throw new Error('AUTH_MODE=dev is not allowed in production');
  }
  return env;
}
