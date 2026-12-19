import { z } from 'zod';
import { CLAUDE_EFFORTS } from './ai/claudeProvider.js';
import { DEFAULT_CLAUDE_EFFORT, DEFAULT_CLAUDE_MODEL, DEFAULT_GEMINI_MODEL } from './ai/factory.js';

const EnvSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().default(4000),
  AUTH_MODE: z.enum(['dev', 'supabase']).default('dev'),
  DATA_BACKEND: z.enum(['memory', 'supabase']).default('memory'),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  AI_PROVIDER: z.enum(['gemini', 'claude', 'mock']).default('mock'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default(DEFAULT_GEMINI_MODEL),
  ANTHROPIC_API_KEY: z.string().optional(),
  CLAUDE_MODEL: z.string().default(DEFAULT_CLAUDE_MODEL),
  CLAUDE_EFFORT: z.enum([...CLAUDE_EFFORTS, 'default']).default(DEFAULT_CLAUDE_EFFORT),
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
  if (env.AI_PROVIDER === 'claude' && !env.ANTHROPIC_API_KEY) {
    throw new Error('AI_PROVIDER=claude requires ANTHROPIC_API_KEY');
  }
  const needsSupabase = env.AUTH_MODE === 'supabase' || env.DATA_BACKEND === 'supabase';
  if (needsSupabase && !env.SUPABASE_URL) throw new Error('AUTH_MODE/DATA_BACKEND=supabase requires SUPABASE_URL');
  if (env.DATA_BACKEND === 'supabase' && !env.SUPABASE_PUBLISHABLE_KEY) {
    throw new Error('DATA_BACKEND=supabase requires SUPABASE_PUBLISHABLE_KEY');
  }
  if (env.DATA_BACKEND === 'supabase' && env.AUTH_MODE !== 'supabase') {
    throw new Error('DATA_BACKEND=supabase needs AUTH_MODE=supabase (RLS needs real Supabase tokens)');
  }
  if (env.NODE_ENV === 'production' && (env.AUTH_MODE === 'dev' || env.DATA_BACKEND === 'memory')) {
    throw new Error('AUTH_MODE=dev / DATA_BACKEND=memory are not allowed in production');
  }
  return env;
}
