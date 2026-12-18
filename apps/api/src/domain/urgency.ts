import { EXPIRING_SOON_DAYS } from './constants.js';

export type Urgency = 'expired' | 'expiring_soon' | 'fresh' | 'no_date';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** True for a valid IANA time zone name such as "Asia/Bangkok". */
export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * The user's local calendar date (YYYY-MM-DD) at instant `now` in `timeZone`.
 * Expiry dates are calendar dates, so "today" must be the user's local day,
 * not the server's UTC day (e.g. 01:00 in Bangkok is still the previous day in UTC).
 */
export function localDate(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Whole calendar days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** Add whole days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface UrgencyInfo {
  urgency: Urgency;
  /** Days until expiry; 0 = expires today, negative = expired. null when no date. */
  daysLeft: number | null;
}

/**
 * Classify an expiry date relative to the user's local "today".
 * - Expired: expiry date is before today.
 * - Expiring Soon: today .. today+3 (an item that expires today is still "Expiring Soon").
 * - Fresh: more than 3 days away.
 * - no_date: date missing (should not happen for saved items, handled defensively).
 */
export function classifyExpiry(expiryDate: string | null | undefined, today: string): UrgencyInfo {
  if (!expiryDate || !isIsoDate(expiryDate)) return { urgency: 'no_date', daysLeft: null };
  const daysLeft = daysBetween(today, expiryDate);
  if (daysLeft < 0) return { urgency: 'expired', daysLeft };
  if (daysLeft <= EXPIRING_SOON_DAYS) return { urgency: 'expiring_soon', daysLeft };
  return { urgency: 'fresh', daysLeft };
}

const URGENCY_ORDER: Record<Urgency, number> = { expired: 0, expiring_soon: 1, fresh: 2, no_date: 3 };

/** Sort by nearest expiry first; items without a date go last; ties broken by name. */
export function compareByExpiry<T extends { expiryDate: string | null; name: string }>(a: T, b: T): number {
  if (a.expiryDate && b.expiryDate && a.expiryDate !== b.expiryDate) {
    return a.expiryDate < b.expiryDate ? -1 : 1;
  }
  if (!a.expiryDate && b.expiryDate) return 1;
  if (a.expiryDate && !b.expiryDate) return -1;
  return a.name.localeCompare(b.name);
}

export function urgencyRank(u: Urgency): number {
  return URGENCY_ORDER[u];
}
