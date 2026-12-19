import { m, type Locale } from '../i18n/core';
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
  /** Language of the notification text; part of the signature so a language change reschedules. Default 'en'. */
  locale?: Locale;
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
  const t = m(s.locale ?? 'en').reminder;
  if (s.leadDays > 0) {
    out.push({
      kind: 'lead',
      fireAt: atLocalHour(addDaysIso(item.expiryDate, -s.leadDays), s.hour),
      title: t.leadTitle(item.name, s.leadDays),
      body: t.leadBody,
    });
  }
  if (s.onExpiryDay) {
    out.push({
      kind: 'day',
      fireAt: atLocalHour(item.expiryDate, s.hour),
      title: t.dayTitle(item.name),
      body: t.dayBody,
    });
  }
  return out.filter((r) => r.fireAt.getTime() > now.getTime());
}

/** Anything that changes the reminders → reschedule. */
export function reminderSignature(item: PlanItem, s: ReminderSettings): string {
  return [item.name, item.expiryDate, item.status, s.leadDays, s.onExpiryDay, s.hour, s.locale ?? 'en'].join('|');
}
