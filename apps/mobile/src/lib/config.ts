/**
 * Public build-time config from apps/mobile/.env (bundled into the app, so ONLY public values):
 *   EXPO_PUBLIC_API_URL=http://192.168.1.20:4000      your computer's LAN IP while testing on a phone
 *   EXPO_PUBLIC_SUPABASE_URL=https://<project-id>.supabase.co
 *   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
 * Never put the Supabase secret key or any AI (Gemini/Anthropic) key here.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
export const SUPABASE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
