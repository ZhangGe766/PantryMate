import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors.js';

/**
 * Authentication boundary.
 *
 * Account and data-access security (Supabase Auth JWT verification, RLS policies)
 * is delivered and tested independently by the security owner. This module only
 * defines the slot that their verifier plugs into: given a bearer token, return the
 * authenticated user id, or null when the token is invalid.
 *
 * Until that deliverable arrives, a clearly-labelled development verifier lets the
 * business modules be built and tested. It is refused when NODE_ENV=production.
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
    try {
      const result = await verifier.verify(token);
      if (!result) return next(new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired token'));
      req.userId = result.userId;
      next();
    } catch {
      next(new AppError(401, 'UNAUTHENTICATED', 'Token verification failed'));
    }
  };
}

export function userIdOf(req: Request): string {
  if (!req.userId) throw new AppError(401, 'UNAUTHENTICATED', 'Not authenticated');
  return req.userId;
}
