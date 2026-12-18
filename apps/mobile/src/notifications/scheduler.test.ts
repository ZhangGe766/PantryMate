import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Scheduler tests (F4) against in-memory fakes of expo-notifications and AsyncStorage.
 * They check the bookkeeping (which IDs are scheduled, cancelled and remembered); whether
 * Android actually fires the notification is a device test (docs/test-records/notifications/).
 */
type Req = { identifier: string; content: { title: string; data: Record<string, unknown> }; trigger: { date?: Date } };
const os = vi.hoisted(() => ({
  scheduled: new Map<string, Req>(),
  next: 0,
  permission: { granted: true, canAskAgain: true },
  asked: 0,
  store: new Map<string, string>(),
}));

vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => os.store.get(k) ?? null,
    setItem: async (k: string, v: string) => void os.store.set(k, v),
    removeItem: async (k: string) => void os.store.delete(k),
  },
}));
vi.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  setNotificationHandler: () => undefined,
  setNotificationChannelAsync: async () => null,
  getNotificationChannelAsync: async () => null,
  getPermissionsAsync: async () => ({ ...os.permission }),
  requestPermissionsAsync: async () => {
    os.asked += 1;
    os.permission = { granted: true, canAskAgain: true };
    return { ...os.permission };
  },
  scheduleNotificationAsync: async (r: { content: Req['content']; trigger: Req['trigger'] }) => {
    const identifier = `n${++os.next}`;
    os.scheduled.set(identifier, { identifier, content: r.content, trigger: r.trigger });
    return identifier;
  },
  cancelScheduledNotificationAsync: async (id: string) => void os.scheduled.delete(id),
  cancelAllScheduledNotificationsAsync: async () => os.scheduled.clear(),
  getAllScheduledNotificationsAsync: async () => [...os.scheduled.values()],
}));

const S = await import('./scheduler');

const settings = { leadDays: 3, onExpiryDay: true, hour: 9 };
const NOW = new Date(2026, 11, 18, 12);
const milk = { id: 'milk', name: 'Milk', expiryDate: '2026-12-25', status: 'active' as const };
const eggs = { id: 'eggs', name: 'Eggs', expiryDate: '2026-12-30', status: 'active' as const };
const map = () => JSON.parse(os.store.get('pm.reminders.v1') ?? '{}') as Record<string, { ids: string[]; at?: number[] }>;
const forItem = (id: string) => [...os.scheduled.values()].filter((r) => r.content.data.itemId === id);
const fireDay = (r: Req) => [r.trigger.date!.getMonth() + 1, r.trigger.date!.getDate(), r.trigger.date!.getHours()];

beforeEach(() => {
  os.scheduled.clear();
  os.store.clear();
  os.next = 0;
  os.asked = 0;
  os.permission = { granted: true, canAskAgain: true };
});

describe('syncItem: schedule on add (FR-F4-02)', () => {
  it('schedules a lead-time and an expiry-day reminder and remembers their IDs', async () => {
    const ids = await S.syncItem(milk, settings, NOW);
    expect(ids).toHaveLength(2);
    expect(forItem('milk').map(fireDay)).toEqual([[12, 22, 9], [12, 25, 9]]);
    expect(map().milk!.ids).toEqual(ids);
  });
  it('is idempotent when nothing changed', async () => {
    const a = await S.syncItem(milk, settings, NOW);
    const b = await S.syncItem(milk, settings, NOW);
    expect(b).toEqual(a);
    expect(os.scheduled.size).toBe(2);
  });
  it('schedules nothing without permission', async () => {
    os.permission = { granted: false, canAskAgain: false };
    expect(await S.syncItem(milk, settings, NOW)).toEqual([]);
    expect(os.scheduled.size).toBe(0);
    expect(map().milk).toBeUndefined();
  });
  it('skips times that have passed (FR-F4-06)', async () => {
    await S.syncItem(milk, settings, new Date(2026, 11, 24, 12));
    expect(forItem('milk').map((r) => r.content.data.kind)).toEqual(['day']);
  });
});

describe('reschedule on date change (FR-F4-03)', () => {
  it('cancels the old IDs and schedules for the new date', async () => {
    const old = await S.syncItem(milk, settings, NOW);
    const now = await S.syncItem({ ...milk, expiryDate: '2026-12-28' }, settings, NOW);
    for (const id of old) expect(os.scheduled.has(id)).toBe(false);
    expect(forItem('milk').map(fireDay)).toEqual([[12, 25, 9], [12, 28, 9]]);
    expect(map().milk!.ids).toEqual(now);
  });
});

describe('cancel on consume, discard or delete (FR-F4-04)', () => {
  it('removes only that item’s reminders', async () => {
    await S.syncItem(milk, settings, NOW);
    await S.syncItem(eggs, settings, NOW);
    await S.cancelItem('milk');
    expect(forItem('milk')).toHaveLength(0);
    expect(forItem('eggs')).toHaveLength(2);
    expect(map().milk).toBeUndefined();
  });
  it('also cancels reminders the map lost track of', async () => {
    await S.syncItem(milk, settings, NOW);
    os.store.clear(); // e.g. storage wiped while OS notifications survived
    await S.cancelItem('milk');
    expect(forItem('milk')).toHaveLength(0);
  });
});

describe('settings change → reschedule all (FR-F4-05)', () => {
  it('moves every active item to the new lead time', async () => {
    await S.resyncAll([milk, eggs], settings, NOW);
    const r = await S.resyncAll([milk, eggs], { ...settings, leadDays: 1, hour: 18 }, NOW);
    expect(r.scheduled).toBe(4);
    expect(forItem('milk').map(fireDay)).toEqual([[12, 24, 18], [12, 25, 18]]);
    expect(forItem('eggs').map(fireDay)).toEqual([[12, 29, 18], [12, 30, 18]]);
    expect(os.scheduled.size).toBe(4);
  });
  it('turning the expiry-day reminder off leaves only lead reminders', async () => {
    await S.resyncAll([milk], settings, NOW);
    await S.resyncAll([milk], { ...settings, onExpiryDay: false }, NOW);
    expect(forItem('milk').map((r) => r.content.data.kind)).toEqual(['lead']);
  });
});

describe('resync with the server inventory (FR-F4-07)', () => {
  it('new device / reinstall: builds reminders for all active items', async () => {
    const r = await S.resyncAll([milk, eggs, { ...eggs, id: 'old', status: 'consumed' }], settings, NOW);
    expect(r).toEqual({ scheduled: 4, cancelled: 0, orphans: 0 });
    expect(Object.keys(map()).sort()).toEqual(['eggs', 'milk']);
  });
  it('cancels items that are no longer active on the server (e.g. consumed on another phone)', async () => {
    await S.resyncAll([milk, eggs], settings, NOW);
    const r = await S.resyncAll([eggs], settings, NOW);
    expect(r.cancelled).toBe(1);
    expect(forItem('milk')).toHaveLength(0);
  });
  it('reschedules reminders the OS lost', async () => {
    await S.resyncAll([milk], settings, NOW);
    os.scheduled.clear(); // e.g. notifications cleared by the system
    const r = await S.resyncAll([milk], settings, NOW);
    expect(r.scheduled).toBe(2);
    expect(forItem('milk')).toHaveLength(2);
  });
  it('does not reschedule a reminder that already fired', async () => {
    await S.resyncAll([milk], settings, NOW);
    const [lead] = forItem('milk');
    os.scheduled.delete(lead!.identifier); // the lead reminder fired on 22 Dec
    const before = [...os.scheduled.keys()];
    await S.resyncAll([milk], settings, new Date(2026, 11, 23, 8));
    expect([...os.scheduled.keys()]).toEqual(before);
  });
  it('cancels PantryMate reminders unknown to the map, without duplicating', async () => {
    await S.resyncAll([milk], settings, NOW);
    os.store.clear();
    const r = await S.resyncAll([milk], settings, NOW);
    expect(r.orphans).toBe(2);
    expect(forItem('milk')).toHaveLength(2);
  });
  it('leaves non-item notifications (PoC test pings) alone', async () => {
    const id = await S.scheduleTest(60);
    await S.resyncAll([milk], settings, NOW);
    expect(os.scheduled.has(id)).toBe(true);
  });
  it('sign-out clears everything (FR-F4-07)', async () => {
    await S.resyncAll([milk, eggs], settings, NOW);
    await S.clearAll();
    expect(os.scheduled.size).toBe(0);
    expect(map()).toEqual({});
  });
});

describe('concurrency', () => {
  it('a save during the start-up resync keeps both items’ IDs in the map', async () => {
    await Promise.all([S.resyncAll([milk], settings, NOW), S.syncItem(eggs, settings, NOW)]);
    expect(Object.keys(map()).sort()).toEqual(['eggs', 'milk']);
    expect(os.scheduled.size).toBe(4);
    await S.cancelItem('eggs');
    expect(forItem('eggs')).toHaveLength(0);
  });
});

describe('permission is asked once, when first needed (FR-F4-01)', () => {
  it('asks on the first saved item only', async () => {
    os.permission = { granted: false, canAskAgain: true };
    await S.remindersForNewItem(milk, settings);
    expect(os.asked).toBe(1);
    await S.remindersForNewItem(eggs, settings);
    expect(os.asked).toBe(1);
  });
  it('does not ask again after a refusal, and saving still works', async () => {
    os.permission = { granted: false, canAskAgain: true };
    await AsyncStorageSet('pm.reminders.asked.v1', 'x');
    expect(await S.remindersForNewItem(milk, settings)).toEqual([]);
    expect(os.asked).toBe(0);
  });
});

async function AsyncStorageSet(k: string, v: string) {
  os.store.set(k, v);
}
