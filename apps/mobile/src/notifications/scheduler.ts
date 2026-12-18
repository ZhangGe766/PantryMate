import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { m } from '../i18n/core';
import { planReminders, reminderSignature, type PlanItem, type ReminderSettings } from './plan';

/**
 * Device-side reminder scheduler (F4, ADR-005, ADR-013).
 * Local notifications live only on this phone, so the item → notification-ID map is
 * stored locally in AsyncStorage. The server never sends push notifications.
 */
const MAP_KEY = 'pm.reminders.v1';
export const CHANNEL_ID = 'expiry-reminders';

/** `at` = fire times (epoch ms) of `ids`, same order; used to tell fired reminders from lost ones. */
type Entry = { ids: string[]; signature: string; at?: number[] };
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

/**
 * All map read-modify-write sequences run one at a time. Without this, the start-up resync
 * and a save on the confirm screen can interleave and one of them overwrites the other's
 * notification IDs, leaving reminders that can no longer be cancelled.
 */
let queue: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

/**
 * True if every reminder of this entry that should still be pending is in the OS schedule.
 * Reminders whose time has passed have fired (or were skipped) and are not expected.
 */
export function entryIntact(entry: Entry, scheduled: Set<string>, now: number): boolean {
  return entry.ids.every((id, i) => {
    const at = entry.at?.[i];
    if (at != null && at <= now) return true;
    return scheduled.has(id);
  });
}

async function scheduledIdSet(): Promise<Set<string>> {
  return new Set((await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier));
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
      name: m().reminder.channel,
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

const ASKED_KEY = 'pm.reminders.asked.v1';

/**
 * FR-F4-01: ask for notification permission the first time the user saves an item (the first
 * moment reminders are needed), once only. A refusal is respected; the settings screen
 * explains how to turn reminders on later.
 */
export async function askOnceForReminders(): Promise<PermissionState> {
  const current = await getPermission();
  if (current !== 'undetermined') return current;
  if (await AsyncStorage.getItem(ASKED_KEY)) return current;
  await AsyncStorage.setItem(ASKED_KEY, new Date().toISOString());
  return requestPermission();
}

/** After saving a new item: ask once if needed, then schedule its reminders. Never throws. */
export async function remindersForNewItem(item: PlanItem, settings: ReminderSettings): Promise<string[]> {
  try {
    await askOnceForReminders();
    return await syncItem(item, settings);
  } catch (e) {
    console.warn(`[notifications] could not schedule reminders: ${(e as Error).message}`);
    return [];
  }
}

async function cancelIds(ids: string[]) {
  for (const id of ids) await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
}

async function syncOne(map: ReminderMap, item: PlanItem, settings: ReminderSettings, now: Date, scheduled: Set<string>): Promise<string[]> {
  const signature = reminderSignature(item, settings);
  const existing = map[item.id];
  if (existing && existing.signature === signature && entryIntact(existing, scheduled, now.getTime())) return existing.ids;
  if (existing) await cancelIds(existing.ids);
  delete map[item.id];

  if ((await getPermission()) !== 'granted') return [];
  const channelId = await ensureChannel();
  const ids: string[] = [];
  const at: number[] = [];
  for (const r of planReminders(item, settings, now)) {
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { itemId: item.id, kind: r.kind } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.fireAt, channelId },
    });
    ids.push(id);
    at.push(r.fireAt.getTime());
  }
  if (ids.length) map[item.id] = { ids, signature, at };
  return ids;
}

/**
 * Schedule (or reschedule) reminders for one item. Safe to call after every create/edit:
 * unchanged items keep their reminders, a changed name/date/setting cancels the old IDs first
 * (FR-F4-02, FR-F4-03), and reminders the OS no longer holds are scheduled again.
 */
export function syncItem(item: PlanItem, settings: ReminderSettings, now = new Date()): Promise<string[]> {
  return locked(async () => {
    const map = await readMap();
    const ids = await syncOne(map, item, settings, now, await scheduledIdSet());
    await writeMap(map);
    return ids;
  });
}

/** Cancel when an item is consumed, discarded or deleted (FR-F4-04). */
export function cancelItem(itemId: string): Promise<void> {
  return locked(async () => {
    const map = await readMap();
    const entry = map[itemId];
    if (entry) await cancelIds(entry.ids);
    // Also catch reminders for this item that the map lost track of.
    for (const n of await Notifications.getAllScheduledNotificationsAsync()) {
      if ((n.content.data as { itemId?: unknown } | null)?.itemId === itemId) await cancelIds([n.identifier]);
    }
    delete map[itemId];
    await writeMap(map);
  });
}

export interface ResyncResult {
  /** Reminders pending on this phone for active items after the resync. */
  scheduled: number;
  /** Items whose reminders were cancelled because they are no longer active. */
  cancelled: number;
  /** PantryMate reminders found in the OS with no entry in the local map (cancelled). */
  orphans: number;
}

/**
 * Bring device reminders in line with the server inventory (FR-F4-05, FR-F4-07): used after
 * login on a new device or reinstall, after changing reminder settings, and on app start.
 * Cancels reminders of items that are no longer active, cancels PantryMate reminders the map
 * does not know about, reschedules entries the OS lost, and schedules missing ones.
 */
export function resyncAll(items: PlanItem[], settings: ReminderSettings, now = new Date()): Promise<ResyncResult> {
  return locked(async () => {
    const map = await readMap();
    const active = items.filter((i) => i.status === 'active');
    const activeIds = new Set(active.map((i) => i.id));
    let cancelled = 0;
    for (const id of Object.keys(map)) {
      if (!activeIds.has(id)) {
        await cancelIds(map[id]!.ids);
        delete map[id];
        cancelled += 1;
      }
    }
    const known = new Set(Object.values(map).flatMap((e) => e.ids));
    let orphans = 0;
    const osList = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of osList) {
      const data = n.content.data as { itemId?: unknown } | null;
      if (typeof data?.itemId === 'string' && !known.has(n.identifier)) {
        await cancelIds([n.identifier]);
        orphans += 1;
      }
    }
    const scheduledSet = await scheduledIdSet();
    let scheduled = 0;
    for (const it of active) scheduled += (await syncOne(map, it, settings, now, scheduledSet)).length;
    await writeMap(map);
    return { scheduled, cancelled, orphans };
  });
}

/** Sign-out: remove all of this user's reminders from the device. */
export function clearAll(): Promise<void> {
  return locked(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await AsyncStorage.removeItem(MAP_KEY);
  });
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
