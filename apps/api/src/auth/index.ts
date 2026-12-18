import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors.js';
import { runAsUser } from './requestContext.js';

/**
 * Authentication boundary.
 *
 * A verifier turns a bearer token into the authenticated user id, or null when the
 * token is invalid (→ HTTP 401). Production uses createSupabaseVerifier
 * (supabaseVerifier.ts, JWKS signature check). The clearly-labelled development
 * verifier below exists only for offline UI work and is refused when NODE_ENV=production.
 */
export interface AuthVerifier {
  readonly name: string;
  verify(token: string): Promise<{ userId: string } | null>;
}

declare module 'express-serve-static-core' {
  interface Request {
    userId?: string;
  }
}

/** DEV ONLY: accepts "dev.<userId>" tokens. Not a security mechanism. */
export const devVerifier: AuthVerifier = {
  name: 'dev (insecure, development only)',
  async verify(token) {
    const m = /^dev\.([a-zA-Z0-9_-]{3,64})$/.exec(token);
    return m?.[1] ? { userId: m[1] } : null;
  },
};

export function requireAuth(verifier: AuthVerifier) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.header('authorization') ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return next(new AppError(401, 'UNAUTHENTICATED', 'Missing bearer token'));
    }
    let result: { userId: string } | null;
    try {
      result = await verifier.verify(token);
    } catch {
      return next(new AppError(401, 'UNAUTHENTICATED', 'Token verification failed'));
    }
    if (!result) return next(new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired token'));
    req.userId = result.userId;
    // Everything after this middleware runs "as" this user (see requestContext.ts).
    runAsUser({ userId: result.userId, accessToken: token }, () => next());
  };
}

export function userIdOf(req: Request): string {
  if (!req.userId) throw new AppError(401, 'UNAUTHENTICATED', 'Not authenticated');
  return req.userId;
}
