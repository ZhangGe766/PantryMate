import { describe, expect, it } from 'vitest';
import { isValidGtin, mapOffCategory } from '../src/services/barcode.js';

describe('barcode helpers (F2)', () => {
  it('validates GS1 check digits', () => {
    expect(isValidGtin('3017624010701')).toBe(true); // EAN-13
    expect(isValidGtin('3017624010702')).toBe(false);
    expect(isValidGtin('036000291452')).toBe(true); // UPC-A
    expect(isValidGtin('96385074')).toBe(true); // EAN-8
    expect(isValidGtin('12345')).toBe(false);
    expect(isValidGtin('abcdefghijklm')).toBe(false);
  });
  it('maps Open Food Facts category tags', () => {
    expect(mapOffCategory(['en:dairies', 'en:milks'])).toBe('dairy');
    expect(mapOffCategory(['en:breakfasts', 'en:spreads', 'en:sweet-spreads'])).toBe('condiments_sauces');
    expect(mapOffCategory(['en:frozen-foods', 'en:pizzas'])).toBe('frozen_prepared');
    expect(mapOffCategory(undefined)).toBe('other');
  });
});
