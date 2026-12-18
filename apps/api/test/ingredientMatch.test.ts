import { describe, expect, it } from 'vitest';
import { findMatch, isStaple, nameTokens, sameIngredient } from '../src/domain/ingredientMatch.js';

describe('ingredient matching (ADR-035)', () => {
  it('matches plurals, case and extra descriptive words', () => {
    expect(sameIngredient('Tomatoes', 'tomato')).toBe(true);
    expect(sameIngredient('cherry tomatoes', 'Tomato')).toBe(true);
    expect(sameIngredient('Meiji fresh milk', 'milk')).toBe(true);
    expect(sameIngredient('2 large eggs', 'Eggs')).toBe(true);
    expect(sameIngredient('berries', 'berry')).toBe(true);
    expect(sameIngredient('Spinach (baby)', 'spinach')).toBe(true);
  });
  it('matches whole words only and does not confuse different cuts', () => {
    expect(sameIngredient('eggplant', 'egg')).toBe(false);
    expect(sameIngredient('chicken breast', 'chicken thigh')).toBe(false);
    expect(sameIngredient('pineapple', 'apple')).toBe(false);
    expect(sameIngredient('', 'milk')).toBe(false);
    expect(nameTokens('Fresh, chopped onions')).toEqual(['onion']);
  });
  it('prefers the exact item when several match', () => {
    const items = [{ name: 'Milk' }, { name: 'Oat milk' }];
    expect(findMatch('oat milk', items)?.name).toBe('Oat milk');
    expect(findMatch('milk', items)?.name).toBe('Milk');
    expect(findMatch('rice', items)).toBeUndefined();
  });
  it('knows the few pantry staples that need not be listed as missing', () => {
    expect(isStaple('salt')).toBe(true);
    expect(isStaple('olive oil')).toBe(true);
    expect(isStaple('garlic')).toBe(false);
  });
});
