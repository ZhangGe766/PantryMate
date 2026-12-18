import { describe, expect, it } from 'vitest';
import fk from '../src/domain/foodkeeper-products.json' with { type: 'json' };
import { matchProduct, stems, toProducts, type ProductRow } from '../src/domain/foodkeeper.js';
import { getShelfLifeReference, SHELF_LIFE_SOURCE, suggestExpiryDate } from '../src/domain/shelfLife.js';
import { createHash } from 'node:crypto';

// Expected values below are read from the official FoodKeeper v128 rows in foodkeeper-products.json.
describe('USDA FoodKeeper product references (F3, ADR-030)', () => {
  it('committed table is intact (661 rows, SHA-256 recorded at import)', () => {
    expect(fk.rows).toHaveLength(661);
    expect(createHash('sha256').update(JSON.stringify(fk.rows), 'utf8').digest('hex')).toBe(fk.rowsSha256);
    expect(fk.dataVersion).toBe(128);
  });

  it('matches by item name within compatible categories and suggests the shorter time', () => {
    const r = getShelfLifeReference('dairy', 'fridge', 'Greek yogurt');
    expect(r).toMatchObject({ basis: 'product', status: 'days', days: 7, maxDays: 14, product: { name: 'Yogurt' } });
    expect(r.note).toMatch(/USDA FoodKeeper, Yogurt: 7–14 days in the fridge/);
    expect(r.note).toMatch(/Reference only/);
    expect(suggestExpiryDate('dairy', 'fridge', '2026-12-28', 'Greek yogurt')).toBe('2027-01-04');
  });

  it('uses subtitle words to pick the closer product (chicken thighs → chicken parts, not whole chicken)', () => {
    const r = getShelfLifeReference('poultry', 'freezer', 'Chicken thighs');
    expect(r.product).toMatchObject({ name: 'Chicken parts', subtitle: 'legs or thighs' });
    expect(r.days).toBe(270);
    expect(getShelfLifeReference('poultry', 'fridge', 'Chicken thighs')).toMatchObject({ days: 1, maxDays: 2 });
  });

  it('reports FoodKeeper instructions instead of inventing a number', () => {
    expect(getShelfLifeReference('dairy', 'fridge', 'Milk')).toMatchObject({ status: 'use_by', days: null, product: { name: 'Milk' } });
    expect(getShelfLifeReference('dairy', 'freezer', 'Milk')).toMatchObject({ status: 'days', days: 90 });
    expect(getShelfLifeReference('eggs', 'fridge', 'Eggs')).toMatchObject({ days: 21, maxDays: 35, product: { subtitle: 'in shell' } });
    expect(getShelfLifeReference('eggs', 'freezer', 'Eggs')).toMatchObject({ status: 'not_recommended', days: null });
    expect(getShelfLifeReference('fruits', 'pantry', 'Bananas')).toMatchObject({ status: 'ripe', days: null });
    expect(getShelfLifeReference('grains_pasta', 'pantry', 'White rice')).toMatchObject({ days: 730 });
  });

  it('falls back to the labelled category estimate when FoodKeeper has no figure for the zone', () => {
    const r = getShelfLifeReference('vegetables', 'fridge', 'Tomatoes');
    expect(r).toMatchObject({ basis: 'category', days: 5, product: null });
    expect(r.note).toMatch(/FoodKeeper has no fridge time for Tomatoes/);
  });

  it('does not cross categories (milk chocolate as dairy is not "Chocolate"; unknown names use the category)', () => {
    expect(getShelfLifeReference('meat', 'fridge', 'Mystery stew').basis).toBe('category');
    expect(getShelfLifeReference('other', 'fridge', 'Something odd')).toMatchObject({ basis: 'none', days: null });
    // A product only matches when ALL its name words are in the item name.
    expect(getShelfLifeReference('dairy', 'fridge', 'Cream')?.product?.name).toBe('Cream');
    expect(getShelfLifeReference('dairy', 'fridge', 'Sour cream')?.product?.name).toBe('Sour cream');
  });

  it('without a name keeps the old category behaviour', () => {
    expect(getShelfLifeReference('poultry', 'fridge')).toMatchObject({ basis: 'category', days: 1 });
    expect(getShelfLifeReference('dairy', 'pantry')).toMatchObject({ basis: 'none', days: null });
    expect(suggestExpiryDate('other', 'fridge', '2026-12-18')).toBeNull();
  });

  it('labels sources honestly', () => {
    expect(SHELF_LIFE_SOURCE.product.verified).toBe(true);
    expect(SHELF_LIFE_SOURCE.category.verified).toBe(false);
    expect(SHELF_LIFE_SOURCE.category.name).toMatch(/not FoodKeeper/);
  });

  it('stems words simply', () => {
    expect(stems('Tomatoes, Cherries & Eggs')).toEqual(['tomato', 'cherry', 'egg']);
    expect(matchProduct(toProducts(fk.rows as ProductRow[]), '', 'dairy')).toBeNull();
  });
});
