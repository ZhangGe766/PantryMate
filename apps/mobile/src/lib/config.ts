/**
 * Backend base URL. Set EXPO_PUBLIC_API_URL in apps/mobile/.env, e.g.
 *   EXPO_PUBLIC_API_URL=http://192.168.1.20:4000   (your computer's LAN IP while testing on a phone)
 * Only public values belong here: API keys stay on the backend.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
