import { CLAUDE_EFFORTS, ClaudeProvider, type ClaudeEffort } from './claudeProvider.js';
import { GeminiProvider } from './geminiProvider.js';
import { MockProvider } from './mockProvider.js';
import type { AiProvider, AiProviderName } from './provider.js';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_CLAUDE_MODEL = 'claude-haiku-5-5';
export const DEFAULT_CLAUDE_EFFORT: ClaudeEffort = 'low';

export interface ProviderSettings {
  AI_PROVIDER: AiProviderName;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  ANTHROPIC_API_KEY?: string;
  CLAUDE_MODEL?: string;
  /** 'default' sends no effort, so the model's own default applies. */
  CLAUDE_EFFORT?: ClaudeEffort | 'default';
}

/** The one place that turns AI_PROVIDER into a provider (server, benchmarks and scripts). */
export function createProvider(s: ProviderSettings): AiProvider {
  switch (s.AI_PROVIDER) {
    case 'gemini':
      if (!s.GEMINI_API_KEY) throw new Error('AI_PROVIDER=gemini requires GEMINI_API_KEY (apps/api/.env)');
      return new GeminiProvider(s.GEMINI_API_KEY, s.GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
    case 'claude': {
      if (!s.ANTHROPIC_API_KEY) throw new Error('AI_PROVIDER=claude requires ANTHROPIC_API_KEY (apps/api/.env)');
      const effort = s.CLAUDE_EFFORT === 'default' ? undefined : (s.CLAUDE_EFFORT ?? DEFAULT_CLAUDE_EFFORT);
      return new ClaudeProvider(s.ANTHROPIC_API_KEY, s.CLAUDE_MODEL || DEFAULT_CLAUDE_MODEL, effort);
    }
    case 'mock':
      return new MockProvider();
  }
}

const NAMES: readonly AiProviderName[] = ['gemini', 'claude', 'mock'];

/**
 * Provider for benchmark / evaluation scripts: `--provider gemini|claude|mock` (default gemini,
 * the proposal's provider) and optional `--model <id>`; keys and other settings from apps/api/.env.
 */
export function providerFromArgs(argv: string[], env: NodeJS.ProcessEnv = process.env): AiProvider {
  const flag = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const name = (flag('--provider') ?? 'gemini') as AiProviderName;
  if (!NAMES.includes(name)) throw new Error(`--provider must be one of ${NAMES.join(', ')}`);
  const model = flag('--model');
  const effort = env.CLAUDE_EFFORT?.trim() || undefined;
  if (effort && effort !== 'default' && !(CLAUDE_EFFORTS as readonly string[]).includes(effort)) {
    throw new Error(`CLAUDE_EFFORT must be one of ${CLAUDE_EFFORTS.join(', ')}, default`);
  }
  return createProvider({
    AI_PROVIDER: name,
    GEMINI_API_KEY: env.GEMINI_API_KEY,
    GEMINI_MODEL: name === 'gemini' && model ? model : env.GEMINI_MODEL,
    ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY,
    CLAUDE_MODEL: name === 'claude' && model ? model : env.CLAUDE_MODEL,
    CLAUDE_EFFORT: effort as ProviderSettings['CLAUDE_EFFORT'],
  });
}
