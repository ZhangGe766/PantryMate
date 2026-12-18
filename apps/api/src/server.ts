import 'dotenv/config';
import { GeminiProvider } from './ai/geminiProvider.js';
import { MockProvider } from './ai/mockProvider.js';
import { createApp } from './app.js';
import { devVerifier, type AuthVerifier } from './auth/index.js';
import { loadEnv } from './config.js';
import { fileAiLogger } from './lib/aiLog.js';
import { MemoryRepository } from './repo/memory.js';

const env = loadEnv();

function pickVerifier(): AuthVerifier {
  if (env.AUTH_MODE === 'dev') return devVerifier;
  // BLOCKED: the production verifier (Supabase JWT) is delivered by the security owner.
  throw new Error('AUTH_MODE=external: no verifier installed yet (pending security deliverable). See docs/POC_REPORT.md PoC-2.');
}

const ai = env.AI_PROVIDER === 'gemini' ? new GeminiProvider(env.GEMINI_API_KEY!, env.GEMINI_MODEL) : new MockProvider();

const app = createApp({
  repo: new MemoryRepository(env.DATA_FILE),
  verifier: pickVerifier(),
  ai,
  aiLog: fileAiLogger(env.AI_LOG_FILE),
  aiTimeoutMs: env.AI_TIMEOUT_MS,
  off: { baseUrl: env.OFF_BASE_URL, userAgent: env.OFF_USER_AGENT },
  corsOrigin: env.CORS_ORIGIN,
});

app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`PantryMate API on :${env.PORT} (ai=${ai.name}/${ai.model}, auth=${env.AUTH_MODE})`);
  if (ai.name === 'mock') console.log('WARNING: AI_PROVIDER=mock — AI responses are fake demo data.');
  if (env.AUTH_MODE === 'dev') console.log('WARNING: AUTH_MODE=dev — insecure development tokens accepted.');
});
