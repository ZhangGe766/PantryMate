import { m } from '../i18n/core';
import { addDaysIso, isIsoDate } from './dates';
import type { Category, ExpirySource, ShelfLifeReference, Zone } from './types';

/**
 * Pure state helpers for the AI review screen (F5, proposal Flow B step 4): the user confirms
 * each recognised item with a storage zone, quantity and an expiry date that is either typed
 * (printed date) or derived from an editable USDA FoodKeeper shelf-life duration.
 */
export interface ReviewRow {
  key: string;
  name: string;
  category: Category;
  confidence?: number;
  zone: Zone;
  quantity: number;
  unit: string;
  expiryDate: string;
  source: ExpirySource;
  /** Editable shelf-life duration in days; expiryDate = today + days while source is 'reference'. */
  days: number | null;
  /** Reference text shown to the user (product, range, source); null until looked up. */
  refNote: string | null;
}

const PANTRY_CATEGORIES: Category[] = ['grains_pasta', 'canned_jarred', 'snacks', 'condiments_sauces'];
const FREEZER_CATEGORIES: Category[] = ['frozen_prepared'];

export function defaultZone(category: Category): Zone {
  if (FREEZER_CATEGORIES.includes(category)) return 'freezer';
  if (PANTRY_CATEGORIES.includes(category)) return 'pantry';
  return 'fridge';
}

let seq = 0;
export function newRow(p: Partial<ReviewRow> = {}): ReviewRow {
  const category = p.category ?? 'other';
  return { key: String(++seq), name: '', category, zone: defaultZone(category), quantity: 1, unit: 'pcs', expiryDate: '', source: 'printed', days: null, refNote: null, ...p };
}

/** Changing name, category or zone makes a looked-up reference stale: drop it and its date. */
export function editIdentity(row: ReviewRow, patch: Partial<Pick<ReviewRow, 'name' | 'category' | 'zone'>>): ReviewRow {
  const next = { ...row, ...patch };
  const changed = (Object.keys(patch) as (keyof typeof patch)[]).some((k) => patch[k] !== row[k]);
  if (changed && row.source === 'reference') return { ...next, expiryDate: '', source: 'printed', days: null, refNote: null };
  if (changed) return { ...next, refNote: null };
  return next;
}

/** Apply a server reference: fill the duration and the derived date, keep the note visible. */
export function applyReference(row: ReviewRow, ref: ShelfLifeReference, today: string): ReviewRow {
  const refNote = shelfNote(ref, row.zone);
  if (ref.days == null) return { ...row, refNote }; // e.g. "use by printed date": no duration to apply
  return { ...row, days: ref.days, expiryDate: addDaysIso(today, ref.days), source: 'reference', refNote };
}

/** The reference note in the current UI language, built from the API's structured fields. */
export function shelfNote(ref: ShelfLifeReference, zone: Zone): string {
  const product = ref.basis === 'product' && ref.product ? `${ref.product.name}${ref.product.subtitle ? ` (${ref.product.subtitle})` : ''}` : null;
  return m().shelfNote({ basis: ref.basis, status: ref.status, days: ref.days, maxDays: ref.maxDays, product, zone });
}

/** The user edits the duration: recompute the date, still a (user-adjusted) reference. */
export function setDays(row: ReviewRow, days: number, today: string): ReviewRow {
  const d = Math.max(0, Math.round(days));
  return { ...row, days: d, expiryDate: addDaysIso(today, d), source: 'reference' };
}

/** The user types a date: it is their own (printed or estimated) date, not the reference. */
export function setDate(row: ReviewRow, date: string, source: ExpirySource = 'printed'): ReviewRow {
  return { ...row, expiryDate: date, source, days: null };
}

/** Rows that will be saved, and the names of those still missing something. */
export function validateRows(rows: ReviewRow[]): { ready: ReviewRow[]; problems: string[] } {
  const ready = rows.filter((r) => r.name.trim());
  const problems: string[] = [];
  const p = m().confirm.problem;
  for (const r of ready) {
    if (!isIsoDate(r.expiryDate)) problems.push(`${r.name.trim()}: ${p.expiry}`);
    if (!(r.quantity > 0)) problems.push(`${r.name.trim()}: ${p.quantity}`);
    if (!r.unit.trim()) problems.push(`${r.name.trim()}: ${p.unit}`);
  }
  return { ready, problems };
}
