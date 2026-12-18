import 'dotenv/config';
import { GeminiProvider } from './ai/geminiProvider.js';
import { MockProvider } from './ai/mockProvider.js';
import { createApp } from './app.js';
import { devVerifier, type AuthVerifier } from './auth/index.js';
import { createSupabaseVerifier } from './auth/supabaseVerifier.js';
import { loadEnv } from './config.js';
import { fileAiLogger } from './lib/aiLog.js';
import { MemoryRepository } from './repo/memory.js';
import type { Repository } from './repo/types.js';
import { SupabaseRepository, supabasePhotoStore } from './repo/supabase.js';
import { noPhotoStore } from './services/recognition.js';

const env = loadEnv();

function pickVerifier(): AuthVerifier {
  if (env.AUTH_MODE === 'dev') return devVerifier;
  return createSupabaseVerifier({ supabaseUrl: env.SUPABASE_URL! });
}

const supabase =
  env.DATA_BACKEND === 'supabase'
    ? { url: env.SUPABASE_URL!, publishableKey: env.SUPABASE_PUBLISHABLE_KEY!, secretKey: env.SUPABASE_SECRET_KEY || undefined }
    : null;
const repo: Repository = supabase ? new SupabaseRepository(supabase) : new MemoryRepository(env.DATA_FILE);

const ai = env.AI_PROVIDER === 'gemini' ? new GeminiProvider(env.GEMINI_API_KEY!, env.GEMINI_MODEL) : new MockProvider();

const app = createApp({
  repo,
  photos: supabase ? supabasePhotoStore(supabase) : noPhotoStore,
  verifier: pickVerifier(),
  ai,
  aiLog: fileAiLogger(env.AI_LOG_FILE),
  aiTimeoutMs: env.AI_TIMEOUT_MS,
  off: { baseUrl: env.OFF_BASE_URL, userAgent: env.OFF_USER_AGENT },
  corsOrigin: env.CORS_ORIGIN,
});

app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`PantryMate API on :${env.PORT} (ai=${ai.name}/${ai.model}, auth=${env.AUTH_MODE}, data=${env.DATA_BACKEND})`);
  if (ai.name === 'mock') console.log('WARNING: AI_PROVIDER=mock — AI responses are fake demo data.');
  if (env.AUTH_MODE === 'dev') console.log('WARNING: AUTH_MODE=dev — insecure development tokens accepted.');
});
