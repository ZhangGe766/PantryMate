import type { Allergen, Category, Diet, Urgency, Zone } from './types';

export const ZONE_LABEL: Record<Zone, string> = { fridge: 'Fridge', freezer: 'Freezer', pantry: 'Pantry' };

export const CATEGORY_LABEL: Record<Category, string> = {
  vegetables: 'Vegetables', fruits: 'Fruits', dairy: 'Dairy', eggs: 'Eggs', meat: 'Meat', poultry: 'Poultry',
  seafood: 'Seafood', bakery: 'Bakery', grains_pasta: 'Grains & pasta', canned_jarred: 'Canned & jarred',
  condiments_sauces: 'Condiments & sauces', snacks: 'Snacks', beverages: 'Beverages',
  frozen_prepared: 'Frozen & prepared', leftovers: 'Leftovers', other: 'Other',
};

export const ALLERGEN_LABEL: Record<Allergen, string> = {
  peanuts: 'Peanuts', tree_nuts: 'Tree nuts', dairy: 'Dairy', eggs: 'Eggs', gluten: 'Gluten',
  soy: 'Soy', fish: 'Fish', shellfish: 'Shellfish', sesame: 'Sesame',
};

export const DIET_LABEL: Record<Diet, string> = {
  vegetarian: 'Vegetarian', vegan: 'Vegan', halal: 'Halal', low_carb: 'Low-carb',
};

export const URGENCY_LABEL: Record<Urgency, string> = {
  expired: 'Expired', expiring_soon: 'Expiring soon', fresh: 'Fresh', no_date: 'No date',
};

export function daysLeftText(daysLeft: number | null): string {
  if (daysLeft == null) return 'No expiry date';
  if (daysLeft < -1) return `Expired ${-daysLeft} days ago`;
  if (daysLeft === -1) return 'Expired yesterday';
  if (daysLeft === 0) return 'Expires today';
  if (daysLeft === 1) return 'Expires tomorrow';
  return `Expires in ${daysLeft} days`;
}
