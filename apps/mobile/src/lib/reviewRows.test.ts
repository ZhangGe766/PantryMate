import { describe, expect, it } from 'vitest';
import { applyReference, defaultZone, editIdentity, newRow, setDate, setDays, validateRows } from './reviewRows';
import type { ShelfLifeReference } from './types';

const TODAY = '2026-12-18';
const yogurt: ShelfLifeReference = {
  basis: 'product', status: 'days', days: 7, maxDays: 14, suggestedExpiryDate: '2026-12-25',
  product: { id: 1, name: 'Yogurt', subtitle: null }, note: 'USDA FoodKeeper', source: { name: 'USDA FoodKeeper', verified: true, version: 128 },
};
const useBy: ShelfLifeReference = { ...yogurt, status: 'use_by', days: null, maxDays: null, suggestedExpiryDate: null, product: { id: 2, name: 'Milk', subtitle: null }, note: 'Use by the printed date' };

describe('review rows (F5 confirm, Flow B step 4)', () => {
  it('picks a sensible default zone from the category', () => {
    expect(defaultZone('dairy')).toBe('fridge');
    expect(defaultZone('canned_jarred')).toBe('pantry');
    expect(defaultZone('frozen_prepared')).toBe('freezer');
    expect(newRow({ category: 'grains_pasta' }).zone).toBe('pantry');
  });
  it('applies an editable FoodKeeper duration and shows where it came from', () => {
    const r = applyReference(newRow({ name: 'greek yogurt', category: 'dairy' }), yogurt, TODAY);
    expect(r).toMatchObject({ days: 7, expiryDate: '2026-12-25', source: 'reference' });
    expect(r.refNote).toContain('Yogurt');
    expect(r.refNote).toContain('7–14 days');
    expect(setDays(r, 10, TODAY)).toMatchObject({ days: 10, expiryDate: '2026-12-28', source: 'reference' });
  });
  it('a reference without a duration gives no date, only the note', () => {
    const r = applyReference(newRow({ name: 'milk', category: 'dairy' }), useBy, TODAY);
    expect(r.expiryDate).toBe('');
    expect(r.refNote).toContain('printed date');
  });
  it('typing a date makes it the user’s own date', () => {
    const r = setDate(applyReference(newRow({ name: 'yogurt' }), yogurt, TODAY), '2026-12-30');
    expect(r).toMatchObject({ expiryDate: '2026-12-30', source: 'printed', days: null });
  });
  it('changing name, category or zone drops a stale reference date', () => {
    const r = applyReference(newRow({ name: 'yogurt', category: 'dairy' }), yogurt, TODAY);
    expect(editIdentity(r, { zone: 'freezer' })).toMatchObject({ expiryDate: '', days: null, refNote: null, zone: 'freezer' });
    expect(editIdentity(r, { name: 'milk' }).expiryDate).toBe('');
    expect(editIdentity(r, { zone: 'fridge' }).expiryDate).toBe('2026-12-25'); // unchanged
    const printed = setDate(r, '2026-12-30');
    expect(editIdentity(printed, { zone: 'freezer' }).expiryDate).toBe('2026-12-30'); // the user's date stays
  });
  it('only named rows are saved, and each needs a date, quantity and unit', () => {
    const rows = [newRow({ name: 'egg', expiryDate: '2026-12-30' }), newRow({ name: '  ' }), newRow({ name: 'milk', unit: '' })];
    const v = validateRows(rows);
    expect(v.ready.map((r) => r.name)).toEqual(['egg', 'milk']);
    expect(v.problems).toEqual(['milk: expiry date', 'milk: unit']);
  });
});
