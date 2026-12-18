import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * The signed-in user's id and access token for the current request.
 *
 * requireAuth stores them here; the Supabase repository reads the token so that every
 * database call is made AS THAT USER and Row Level Security applies (ADR-028). This
 * avoids threading the token through every service method.
 */
export interface RequestUser {
  userId: string;
  accessToken: string;
}

const storage = new AsyncLocalStorage<RequestUser>();

export function runAsUser<T>(user: RequestUser, fn: () => T): T {
  return storage.run(user, fn);
}

export function currentUser(): RequestUser {
  const u = storage.getStore();
  if (!u) throw new Error('No authenticated user in this request context');
  return u;
}
