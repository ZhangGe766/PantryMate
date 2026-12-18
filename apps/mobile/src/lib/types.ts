// Mirrors apps/api/src/schemas — keep in sync (see docs/API_SPEC.md).
export const ZONES = ['fridge', 'freezer', 'pantry'] as const;
export type Zone = (typeof ZONES)[number];

export const CATEGORIES = [
  'vegetables', 'fruits', 'dairy', 'eggs', 'meat', 'poultry', 'seafood', 'bakery', 'grains_pasta',
  'canned_jarred', 'condiments_sauces', 'snacks', 'beverages', 'frozen_prepared', 'leftovers', 'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const ALLERGENS = ['peanuts', 'tree_nuts', 'dairy', 'eggs', 'gluten', 'soy', 'fish', 'shellfish', 'sesame'] as const;
export type Allergen = (typeof ALLERGENS)[number];
export const DIETS = ['vegetarian', 'vegan', 'halal', 'low_carb'] as const;
export type Diet = (typeof DIETS)[number];

export type Urgency = 'expired' | 'expiring_soon' | 'fresh' | 'no_date';
export type ItemStatus = 'active' | 'consumed' | 'discarded';
export type ExpirySource = 'printed' | 'reference' | 'manual';

export interface Item {
  id: string;
  name: string;
  category: Category;
  quantity: number;
  unit: string;
  zone: Zone;
  expiryDate: string;
  expirySource: ExpirySource;
  status: ItemStatus;
  brand?: string;
  barcode?: string;
  notes?: string;
  urgency: Urgency;
  daysLeft: number | null;
}

export interface ItemInput {
  name: string;
  category: Category;
  quantity: number;
  unit: string;
  zone: Zone;
  expiryDate: string;
  expirySource: ExpirySource;
  brand?: string;
  barcode?: string;
  notes?: string;
}

export interface Dashboard {
  today: string;
  timezone: string;
  counts: Record<Urgency, number>;
  items: Item[];
}

export interface Profile {
  displayName: string;
  allergies: Allergen[];
  diets: Diet[];
  timezone: string;
  notifyLeadDays: number;
  notifyOnExpiryDay: boolean;
  notifyHour: number;
}

export interface Candidate {
  name: string;
  category: Category;
  confidence?: number;
}

export interface RecognitionResponse {
  items: Candidate[];
  source: 'gemini' | 'claude' | 'mock';
  model: string;
  latencyMs: number;
  imageBytes: number;
}

export interface Recipe {
  id: string;
  title: string;
  rationale: string;
  estimatedMinutes: number;
  servings: number;
  ingredients: { name: string; quantity: string; fromInventory: boolean }[];
  usesInventory: string[];
  usesExpiring: string[];
  missingIngredients: string[];
  substitutions: { ingredient: string; substitute: string }[];
  steps: string[];
  /** Server-side mapping of recipe ingredients to the user's items (ADR-035). */
  inventoryMatches: { name: string; itemId: string; ingredient?: string }[];
  needsVerification: boolean;
  verificationNotes: string[];
  source: 'gemini' | 'claude' | 'mock';
}

export interface RecipeResponse {
  recipes: Recipe[];
  rejectedCount: number;
  /** True when every first idea broke a diet rule and the server asked once more. */
  regenerated?: boolean;
  excludedExpired: string[];
  /** Selected/photo items that conflict with the user's allergies or diet; not sent to the AI. */
  excludedConflicts?: string[];
  /** Photo entry: the user's Expiring Soon items that were added automatically. */
  addedExpiring?: string[];
  source: 'gemini' | 'claude' | 'mock';
  latencyMs: number;
  disclaimer: string;
}

export interface SavedRecipe {
  id: string;
  recipe: Recipe;
  createdAt: string;
}

export interface BarcodeProduct {
  barcode: string;
  name: string;
  brand?: string;
  category: Category;
  /** Present when the product came from the user's own earlier item with this barcode. */
  zone?: Zone;
  unit?: string;
}

export type BarcodeSource = 'my_items' | 'cache' | 'openfoodfacts';

export interface ShelfLifeReference {
  /** product = matched a USDA FoodKeeper product; category = general estimate; none = no reference. */
  basis: 'product' | 'category' | 'none';
  status: 'days' | 'use_by' | 'ripe' | 'indef' | 'not_recommended' | 'none';
  days: number | null;
  maxDays: number | null;
  suggestedExpiryDate: string | null;
  product: { id: number; name: string; subtitle: string | null } | null;
  note: string;
  source: { name: string; verified: boolean; version?: number };
}
