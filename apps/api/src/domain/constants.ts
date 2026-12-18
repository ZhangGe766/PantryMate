/** Fixed vocabularies shared by inventory, AI recognition and recipe rules. */

export const STORAGE_ZONES = ['fridge', 'freezer', 'pantry'] as const;
export type StorageZone = (typeof STORAGE_ZONES)[number];

export const CATEGORIES = [
  'vegetables',
  'fruits',
  'dairy',
  'eggs',
  'meat',
  'poultry',
  'seafood',
  'bakery',
  'grains_pasta',
  'canned_jarred',
  'condiments_sauces',
  'snacks',
  'beverages',
  'frozen_prepared',
  'leftovers',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const ITEM_STATUSES = ['active', 'consumed', 'discarded'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const EXPIRY_SOURCES = ['printed', 'reference', 'manual'] as const;
export type ExpirySource = (typeof EXPIRY_SOURCES)[number];

export const ALLERGENS = [
  'peanuts',
  'tree_nuts',
  'dairy',
  'eggs',
  'gluten',
  'soy',
  'fish',
  'shellfish',
  'sesame',
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const DIETS = ['vegetarian', 'vegan', 'halal', 'low_carb'] as const;
export type Diet = (typeof DIETS)[number];

/** Days ahead (inclusive) that count as "Expiring Soon" (ADR-012). */
export const EXPIRING_SOON_DAYS = 3;
