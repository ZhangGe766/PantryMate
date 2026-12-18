import type { Candidate, Recipe, RecipeResponse } from './types';

/**
 * Tiny in-memory hand-off between screens (no global state library needed).
 * Holds the AI recognition candidates under review and the last recipe results.
 */
export const drafts = {
  recognition: null as null | { candidates: Candidate[]; source: 'gemini' | 'claude' | 'mock'; latencyMs: number; imageBytes: number },
  recipeRequest: null as null | { itemIds?: string[]; confirmedIngredients?: { name: string; category?: string }[]; includeExpiringInventory?: boolean },
  recipeResults: null as null | RecipeResponse,
  openRecipe: null as null | { recipe: Recipe; savedId?: string },
};
