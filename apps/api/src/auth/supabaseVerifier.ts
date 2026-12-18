import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { AuthVerifier } from './index.js';

/**
 * Verifies Supabase Auth access tokens (PoC-2, ADR-027).
 *
 * Supabase signs access tokens with an asymmetric key (ES256 or RS256). Its PUBLIC keys
 * are published at `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`, so the API can check
 * the signature without holding any secret. A token is accepted only if:
 *   1. the signature matches one of the published keys (no forged tokens),
 *   2. `iss` is this project's Auth URL (no tokens from another Supabase project),
 *   3. `aud` is "authenticated" and `role` is "authenticated" (a signed-in user, not anon),
 *   4. `exp` is in the future (jose checks this; 30 s clock tolerance),
 *   5. `sub` (the user id) is present.
 * Anything else returns null, and requireAuth turns that into HTTP 401.
 */
export function createSupabaseVerifier(opts: { supabaseUrl: string; keys?: JWTVerifyGetKey }): AuthVerifier {
  const base = opts.supabaseUrl.replace(/\/$/, '');
  const issuer = `${base}/auth/v1`;
  // createRemoteJWKSet downloads the key set once, caches it, and re-downloads when it sees a new key id.
  const keys = opts.keys ?? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

  return {
    name: 'supabase-jwks',
    async verify(token) {
      try {
        const { payload } = await jwtVerify(token, keys, {
          issuer,
          audience: 'authenticated',
          algorithms: ['ES256', 'RS256'],
          clockTolerance: 30,
        });
        if (payload.role !== 'authenticated' || typeof payload.sub !== 'string' || !payload.sub) return null;
        return { userId: payload.sub };
      } catch {
        return null; // bad signature, wrong issuer/audience, expired, malformed ...
      }
    },
  };
}
