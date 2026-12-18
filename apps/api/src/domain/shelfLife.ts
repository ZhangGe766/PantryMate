import type { Category, StorageZone } from './constants.js';
import { addDays } from './urgency.js';

/**
 * Category-level storage-time references, modelled on USDA FoodKeeper guidance.
 *
 * IMPORTANT
 * - These are editable *references*, never food-safety guarantees. The user must
 *   confirm the final expiry date (SRS FR-F3-02, ADR-011).
 * - Values are conservative (lower bound) category-level figures entered by the
 *   developer. They have NOT yet been cross-checked item-by-item against the official
 *   FoodKeeper dataset — see docs/SDD.md "Open items". `verified` stays false until then.
 * - `null` means FoodKeeper does not recommend / has no figure for that storage zone,
 *   so the app asks the user to enter the date themselves.
 */
export interface ShelfLifeReference {
  category: Category;
  zone: StorageZone;
  days: number | null;
  note: string;
}

type Table = Record<Category, Record<StorageZone, number | null>>;

const TABLE: Table = {
  vegetables: { fridge: 5, freezer: 240, pantry: 7 },
  fruits: { fridge: 7, freezer: 240, pantry: 3 },
  dairy: { fridge: 7, freezer: 90, pantry: null },
  eggs: { fridge: 21, freezer: null, pantry: null },
  meat: { fridge: 2, freezer: 120, pantry: null },
  poultry: { fridge: 1, freezer: 270, pantry: null },
  seafood: { fridge: 1, freezer: 90, pantry: null },
  bakery: { fridge: 7, freezer: 90, pantry: 3 },
  grains_pasta: { fridge: null, freezer: null, pantry: 365 },
  canned_jarred: { fridge: null, freezer: null, pantry: 365 },
  condiments_sauces: { fridge: 90, freezer: null, pantry: 180 },
  snacks: { fridge: null, freezer: null, pantry: 60 },
  beverages: { fridge: 7, freezer: null, pantry: 180 },
  frozen_prepared: { fridge: 3, freezer: 90, pantry: null },
  leftovers: { fridge: 3, freezer: 60, pantry: null },
  other: { fridge: null, freezer: null, pantry: null },
};

export const SHELF_LIFE_SOURCE = {
  name: 'USDA FoodKeeper (category-level reference)',
  verified: false,
};

const NOTE = 'Reference only. Check the package date and the food itself; edit if needed.';

export function getShelfLifeReference(category: Category, zone: StorageZone): ShelfLifeReference {
  return { category, zone, days: TABLE[category][zone], note: NOTE };
}

/** Suggested expiry date (YYYY-MM-DD) from a purchase/added date, or null when no reference exists. */
export function suggestExpiryDate(category: Category, zone: StorageZone, fromDate: string): string | null {
  const days = TABLE[category][zone];
  return days == null ? null : addDays(fromDate, days);
}
