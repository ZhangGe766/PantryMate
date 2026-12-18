import type { Category, StorageZone } from './constants.js';
import fk from './foodkeeper-products.json' with { type: 'json' };
import { matchProduct, toProducts, type FoodKeeperProduct, type ProductRow } from './foodkeeper.js';
import { addDays } from './urgency.js';

/**
 * Storage-time references (SRS FR-F3-02, ADR-011, ADR-030).
 *
 * IMPORTANT
 * - These are editable *references*, never food-safety guarantees. The user must confirm
 *   the final expiry date. Nothing here looks at the food itself.
 * - Lookup order:
 *   1. "product": the item name matches a product in the official USDA FSIS FoodKeeper
 *      dataset (v128, src/domain/foodkeeper-products.json). The SHORTER end of the
 *      FoodKeeper range is suggested.
 *   2. "category": no product match → a conservative category-level estimate entered by
 *      the developer (CATEGORY_TABLE). It is NOT FoodKeeper data and is labelled as such.
 *   3. "none": no reference → the user enters the date.
 */

export type ReferenceBasis = 'product' | 'category' | 'none';
/** What FoodKeeper says for this zone: a time range, or one of its special instructions. */
export type ReferenceStatus = 'days' | 'use_by' | 'ripe' | 'indef' | 'not_recommended' | 'none';

export interface ShelfLifeReference {
  category: Category;
  zone: StorageZone;
  basis: ReferenceBasis;
  status: ReferenceStatus;
  /** Suggested days (shorter end of the range). null when there is no time-based reference. */
  days: number | null;
  /** Longer end of the FoodKeeper range (product basis only). */
  maxDays: number | null;
  product: { id: number; name: string; subtitle: string | null } | null;
  note: string;
}

type Table = Record<Category, Record<StorageZone, number | null>>;

/** Fallback only. Conservative developer estimates per category — not FoodKeeper figures. */
const CATEGORY_TABLE: Table = {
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

export const FOODKEEPER = {
  name: 'USDA FSIS FoodKeeper',
  version: fk.dataVersion,
  modified: fk.dataModified,
  url: fk.url,
  rowsSha256: fk.rowsSha256,
};

export const SHELF_LIFE_SOURCE = {
  product: { ...FOODKEEPER, verified: true },
  category: { name: 'PantryMate category estimate (not item-specific, not FoodKeeper)', verified: false },
};

const PRODUCTS: FoodKeeperProduct[] = toProducts(fk.rows as ProductRow[]);
const CHECK = 'Reference only. Check the package date and the food itself; edit if needed.';
const ZONE_WORD: Record<StorageZone, string> = { fridge: 'fridge', freezer: 'freezer', pantry: 'pantry' };

const label = (p: FoodKeeperProduct) => `${p.name.trim()}${p.subtitle ? ` (${p.subtitle.trim()})` : ''}`;

function categoryReference(category: Category, zone: StorageZone, prefix = ''): ShelfLifeReference {
  const days = CATEGORY_TABLE[category][zone];
  return {
    category,
    zone,
    basis: days == null ? 'none' : 'category',
    status: days == null ? 'none' : 'days',
    days,
    maxDays: null,
    product: null,
    note:
      days == null
        ? `${prefix}No storage reference for this item in the ${ZONE_WORD[zone]}. Please enter the date yourself.`
        : `${prefix}General estimate for this category: about ${days} day(s) in the ${ZONE_WORD[zone]}. ${CHECK}`,
  };
}

/**
 * Reference for an item. `name` is optional for backward compatibility; without it only the
 * category estimate can be used.
 */
export function getShelfLifeReference(category: Category, zone: StorageZone, name?: string): ShelfLifeReference {
  const match = name ? matchProduct(PRODUCTS, name, category) : null;
  if (!match) return categoryReference(category, zone);

  const p = match.product;
  const v = p.zones[zone];
  const base = { category, zone, basis: 'product' as const, maxDays: null, product: { id: p.id, name: p.name.trim(), subtitle: p.subtitle?.trim() ?? null } };
  const who = `USDA FoodKeeper, ${label(p)}`;
  if (Array.isArray(v)) {
    const [min, max] = v;
    const range = min === max ? `${min} day(s)` : `${min}–${max} days`;
    const when = min === 0 ? 'use the same day' : `suggested: ${min} day(s), the shorter time`;
    return { ...base, status: 'days', days: min, maxDays: max, note: `${who}: ${range} in the ${ZONE_WORD[zone]} (${when}). ${CHECK}` };
  }
  switch (v) {
    case 'use_by':
      return { ...base, status: 'use_by', days: null, note: `${who}: use the package use-by date in the ${ZONE_WORD[zone]}. Enter the date printed on the package.` };
    case 'ripe':
      return { ...base, status: 'ripe', days: null, note: `${who}: keep in the ${ZONE_WORD[zone]} until ripe; there is no fixed time. Enter a date you are comfortable with.` };
    case 'indef':
      return { ...base, status: 'indef', days: null, note: `${who}: keeps indefinitely in the ${ZONE_WORD[zone]}. Enter the package date if there is one.` };
    case 'no':
      return { ...base, status: 'not_recommended', days: null, note: `${who}: storing it in the ${ZONE_WORD[zone]} is not recommended. Consider another storage area.` };
    default:
      // FoodKeeper has the product but no figure for this zone → category estimate, clearly labelled.
      return categoryReference(category, zone, `USDA FoodKeeper has no ${ZONE_WORD[zone]} time for ${label(p)}. `);
  }
}

/** Suggested expiry date (YYYY-MM-DD) from a purchase/added date, or null when no time-based reference exists. */
export function suggestExpiryDate(category: Category, zone: StorageZone, fromDate: string, name?: string): string | null {
  const ref = getShelfLifeReference(category, zone, name);
  return ref.days == null ? null : addDays(fromDate, ref.days);
}
