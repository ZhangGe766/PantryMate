/**
 * Print a Supabase access token for POC_USER_A (apps/api/.env) so Postman/newman can call the
 * API in AUTH_MODE=supabase. The token expires after about an hour. Never commit or share it.
 *
 *   cd apps/api && npm run token
 */
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, POC_USER_A_EMAIL, POC_USER_A_PASSWORD } = process.env;
if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !POC_USER_A_EMAIL || !POC_USER_A_PASSWORD) {
  console.error('Missing SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, POC_USER_A_EMAIL or POC_USER_A_PASSWORD in apps/api/.env');
  process.exit(1);
}
const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await client.auth.signInWithPassword({ email: POC_USER_A_EMAIL, password: POC_USER_A_PASSWORD });
if (error || !data.session) {
  console.error(`Sign-in failed: ${error?.message ?? 'no session'}`);
  process.exit(1);
}
process.stdout.write(data.session.access_token + '\n');
