import { addDaysIso, atLocalHour } from '../lib/dates';

/**
 * Pure reminder planning (no Expo imports, unit-tested).
 * For an active item: one reminder `leadDays` before expiry and one on the expiry day,
 * both at `hour` local time. Reminders whose time has already passed are skipped (FR-F4-06).
 */
export interface ReminderSettings {
  leadDays: number;
  onExpiryDay: boolean;
  hour: number;
}

export interface PlannedReminder {
  kind: 'lead' | 'day';
  fireAt: Date;
  title: string;
  body: string;
}

export interface PlanItem {
  id: string;
  name: string;
  expiryDate: string;
  status: 'active' | 'consumed' | 'discarded';
}

export function planReminders(item: PlanItem, s: ReminderSettings, now: Date): PlannedReminder[] {
  if (item.status !== 'active') return [];
  const out: PlannedReminder[] = [];
  if (s.leadDays > 0) {
    out.push({
      kind: 'lead',
      fireAt: atLocalHour(addDaysIso(item.expiryDate, -s.leadDays), s.hour),
      title: `${item.name} expires in ${s.leadDays} day${s.leadDays === 1 ? '' : 's'}`,
      body: 'Plan to use it soon. Open PantryMate for recipe ideas.',
    });
  }
  if (s.onExpiryDay) {
    out.push({
      kind: 'day',
      fireAt: atLocalHour(item.expiryDate, s.hour),
      title: `${item.name} expires today`,
      body: 'Check the food before using it.',
    });
  }
  return out.filter((r) => r.fireAt.getTime() > now.getTime());
}

/** Anything that changes the reminders → reschedule. */
export function reminderSignature(item: PlanItem, s: ReminderSettings): string {
  return [item.name, item.expiryDate, item.status, s.leadDays, s.onExpiryDay, s.hour].join('|');
}
