/** Turns Supabase error messages into short, user-facing text. */
export function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Email or password is incorrect.';
  if (/email not confirmed/i.test(message)) return 'Please confirm your email first (check your inbox), then log in.';
  if (/already registered|already exists/i.test(message)) return 'An account with this email already exists. Try logging in.';
  if (/rate limit|too many/i.test(message)) return 'Too many attempts. Please wait a few minutes and try again.';
  if (/network|fetch/i.test(message)) return 'Cannot reach the account service. Check your connection and try again.';
  return message;
}
