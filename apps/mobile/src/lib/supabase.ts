import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';

/**
 * Supabase client for sign-up / log-in only (F1, ADR-027).
 * It holds the PUBLIC project URL and publishable key; both are safe inside the app.
 * Inventory, recipes and AI all go through our own API, which receives the user's
 * access token and verifies it. Null when the app is built without Supabase config
 * (development sign-in mode).
 */
export const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          storage: AsyncStorage, // keeps the session across app restarts
          persistSession: true,
          autoRefreshToken: true, // access tokens last ~1 h; the refresh token renews them
          detectSessionInUrl: false,
        },
      })
    : null;

// Supabase's React Native guidance: only refresh tokens while the app is in the foreground.
if (supabase) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
