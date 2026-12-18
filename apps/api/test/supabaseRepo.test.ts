import { describe, expect, it } from 'vitest';
import { itemFromRow, itemToRow, profileFromRow, profileToRow } from '../src/repo/supabase.js';
import { ProfileSchema } from '../src/schemas/index.js';
import type { InventoryItem } from '../src/repo/types.js';

/** Pure row mapping for the Supabase repository. Live queries are covered by scripts/poc-supabase.ts. */
describe('Supabase row mapping', () => {
  const item: InventoryItem = {
    id: 'a0000000-0000-4000-8000-000000000001',
    userId: 'u0000000-0000-4000-8000-000000000001',
    name: 'Milk',
    category: 'dairy',
    quantity: 1.5,
    unit: 'L',
    zone: 'fridge',
    expiryDate: '2026-12-20',
    expirySource: 'printed',
    status: 'active',
    brand: 'Meiji',
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
  };

  it('round-trips an inventory item; missing optional text becomes null in SQL and undefined back', () => {
    const row = itemToRow(item);
    expect(row).toMatchObject({ user_id: item.userId, expiry_date: '2026-12-20', expiry_source: 'printed', brand: 'Meiji' });
    expect(row).not.toHaveProperty('barcode');
    const back = itemFromRow({ ...row, quantity: '1.5', barcode: null, notes: null });
    expect(back).toEqual(item);
  });

  it('turns an explicit undefined in a patch into null (clears the column)', () => {
    expect(itemToRow({ notes: undefined, status: 'consumed' })).toEqual({ notes: null, status: 'consumed' });
  });

  it('round-trips a profile', () => {
    const p = ProfileSchema.parse({ displayName: 'Z', allergies: ['peanuts'], diets: ['vegetarian'], notifyLeadDays: 2 });
    const row = profileToRow('u1', p);
    expect(row).toMatchObject({ user_id: 'u1', allergies: ['peanuts'], notify_lead_days: 2 });
    expect(profileFromRow(row)).toEqual(p);
  });
});
