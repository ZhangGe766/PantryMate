import { m } from '../i18n/core';

/** Turns Supabase error messages into short, user-facing text in the current UI language. */
export function friendlyAuthError(message: string): string {
  const t = m().auth;
  if (/invalid login credentials/i.test(message)) return t.badCredentials;
  if (/email not confirmed/i.test(message)) return t.notConfirmed;
  if (/already registered|already exists/i.test(message)) return t.exists;
  if (/rate limit|too many/i.test(message)) return t.rateLimit;
  if (/network|fetch/i.test(message)) return t.network;
  return message;
}
