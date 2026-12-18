import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { planReminders, reminderSignature, type PlanItem, type ReminderSettings } from './plan';

/**
 * Device-side reminder scheduler (F4, ADR-005, ADR-013).
 * Local notifications live only on this phone, so the item → notification-ID map is
 * stored locally in AsyncStorage. The server never sends push notifications.
 */
const MAP_KEY = 'pm.reminders.v1';
export const CHANNEL_ID = 'expiry-reminders';

type Entry = { ids: string[]; signature: string };
type ReminderMap = Record<string, Entry>;

async function readMap(): Promise<ReminderMap> {
  try {
    return JSON.parse((await AsyncStorage.getItem(MAP_KEY)) ?? '{}') as ReminderMap;
  } catch {
    return {};
  }
}
async function writeMap(map: ReminderMap) {
  await AsyncStorage.setItem(MAP_KEY, JSON.stringify(map));
}

export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Channel id to put on triggers, or undefined to let expo-notifications use its default channel.
 * On some devices (seen in Expo Go SDK 58 on HONOR REA-AN00 / Android 15, 2026-12-18)
 * setNotificationChannelAsync rejects with a native NullPointerException. A failed channel
 * must not block reminders, so we fall back to an existing channel or the default one.
 */
let channelStatus: 'ok' | 'fallback' | null = null;
export function getChannelStatus() {
  return channelStatus;
}

async function ensureChannel(): Promise<string | undefined> {
  if (Platform.OS !== 'android') return undefined;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Expiry reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
    channelStatus = 'ok';
    return CHANNEL_ID;
  } catch (e) {
    console.warn(`[notifications] setNotificationChannelAsync failed: ${(e as Error).message}`);
  }
  try {
    if (await Notifications.getNotificationChannelAsync(CHANNEL_ID)) {
      channelStatus = 'ok';
      return CHANNEL_ID;
    }
  } catch {
    // ignore: fall through to the default channel
  }
  channelStatus = 'fallback';
  return undefined;
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export async function getPermission(): Promise<PermissionState> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

/** Ask once, when the user first needs reminders (FR-F4-01). The app works without it. */
export async function requestPermission(): Promise<PermissionState> {
  await ensureChannel();
  const p = await Notifications.requestPermissionsAsync();
  return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
}

async function cancelIds(ids: string[]) {
  for (const id of ids) await Notifications.cancelScheduledNotificationAsync(id);
}

/** Schedule (or reschedule) reminders for one item. Safe to call after every create/edit. */
export async function syncItem(item: PlanItem, settings: ReminderSettings, now = new Date()): Promise<string[]> {
  const map = await readMap();
  const signature = reminderSignature(item, settings);
  const existing = map[item.id];
  if (existing && existing.signature === signature) return existing.ids;
  if (existing) await cancelIds(existing.ids);

  if ((await getPermission()) !== 'granted') {
    delete map[item.id];
    await writeMap(map);
    return [];
  }
  const channelId = await ensureChannel();
  const ids: string[] = [];
  for (const r of planReminders(item, settings, now)) {
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { itemId: item.id, kind: r.kind } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.fireAt, channelId },
    });
    ids.push(id);
  }
  if (ids.length) map[item.id] = { ids, signature };
  else delete map[item.id];
  await writeMap(map);
  return ids;
}

/** Cancel when an item is consumed, discarded or deleted (FR-F4-04). */
export async function cancelItem(itemId: string): Promise<void> {
  const map = await readMap();
  const entry = map[itemId];
  if (entry) await cancelIds(entry.ids);
  delete map[itemId];
  await writeMap(map);
}

/**
 * Bring device reminders in line with the server inventory: used after login on a new
 * device, after changing reminder settings, and on app start. Cancels reminders for items
 * that are gone and schedules missing ones.
 */
export async function resyncAll(items: PlanItem[], settings: ReminderSettings): Promise<{ scheduled: number; cancelled: number }> {
  const map = await readMap();
  const activeIds = new Set(items.filter((i) => i.status === 'active').map((i) => i.id));
  let cancelled = 0;
  for (const id of Object.keys(map)) {
    if (!activeIds.has(id)) {
      await cancelItem(id);
      cancelled += 1;
    }
  }
  let scheduled = 0;
  for (const it of items) if (it.status === 'active') scheduled += (await syncItem(it, settings)).length;
  return { scheduled, cancelled };
}

/** Sign-out: remove all of this user's reminders from the device. */
export async function clearAll() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await AsyncStorage.removeItem(MAP_KEY);
}

export async function scheduledCount(): Promise<number> {
  return (await Notifications.getAllScheduledNotificationsAsync()).length;
}

/* ---------- PoC-5 helpers (diagnostics screen only) ---------- */
export async function scheduleTest(seconds: number): Promise<string> {
  const channelId = await ensureChannel();
  return Notifications.scheduleNotificationAsync({
    content: { title: 'PantryMate test reminder', body: `Scheduled ${seconds}s earlier at ${new Date().toLocaleTimeString()}`, data: { test: true } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId },
  });
}
export async function listScheduled() {
  return Notifications.getAllScheduledNotificationsAsync();
}
export async function cancelById(id: string) {
  await Notifications.cancelScheduledNotificationAsync(id);
}
