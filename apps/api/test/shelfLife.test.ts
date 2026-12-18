import { describe, expect, it } from 'vitest';
import { getShelfLifeReference, SHELF_LIFE_SOURCE, suggestExpiryDate } from '../src/domain/shelfLife.js';

describe('shelf-life reference (F3, ADR-011)', () => {
  it('depends on category and storage zone', () => {
    expect(getShelfLifeReference('poultry', 'fridge').days).toBe(1);
    expect(getShelfLifeReference('poultry', 'freezer').days).toBe(270);
    expect(suggestExpiryDate('dairy', 'fridge', '2026-12-28')).toBe('2027-01-04');
  });
  it('returns null where no reference exists (user must enter date)', () => {
    expect(getShelfLifeReference('dairy', 'pantry').days).toBeNull();
    expect(suggestExpiryDate('other', 'fridge', '2026-12-18')).toBeNull();
  });
  it('is labelled as an unverified reference, not a safety guarantee', () => {
    expect(SHELF_LIFE_SOURCE.verified).toBe(false);
    expect(getShelfLifeReference('eggs', 'fridge').note).toMatch(/Reference only/);
  });
});
