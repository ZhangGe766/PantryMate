import type { Category } from '../domain/constants.js';
import { AppError } from '../lib/errors.js';
import type { BarcodeProduct, Repository } from '../repo/types.js';

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** GS1 check digit validation for EAN-8, UPC-A (12), EAN-13 and GTIN-14. */
export function isValidGtin(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** Map Open Food Facts category tags to the app's fixed categories (first match wins). */
const OFF_CATEGORY_MAP: [RegExp, Category][] = [
  [/frozen/, 'frozen_prepared'],
  [/eggs?\b/, 'eggs'],
  [/(milk|dairies|dairy|cheese|yogurt|yoghurt|butter|cream)/, 'dairy'],
  [/(seafood|fish|shrimp|prawn|tuna|salmon)/, 'seafood'],
  [/(poultry|chicken|turkey)/, 'poultry'],
  [/(meat|beef|pork|ham|sausage)/, 'meat'],
  [/(bread|bakery|pastries|biscuits-and-cakes|cakes)/, 'bakery'],
  [/(pasta|rice|cereal|grain|noodle|flour)/, 'grains_pasta'],
  [/(canned|tinned|preserves|jams)/, 'canned_jarred'],
  [/(sauce|condiment|spread|dressing|vinegar|oil|spices)/, 'condiments_sauces'],
  [/(snack|chips|crisps|chocolate|candies|confectioner|sweet)/, 'snacks'],
  [/(beverage|drink|juice|water|soda|coffee|tea)/, 'beverages'],
  [/(fruit)/, 'fruits'],
  [/(vegetable|legume)/, 'vegetables'],
  [/(meal|prepared|ready)/, 'frozen_prepared'],
];

export function mapOffCategory(tags: string[] | undefined): Category {
  const joined = (tags ?? []).join(' ').toLowerCase();
  for (const [re, cat] of OFF_CATEGORY_MAP) if (re.test(joined)) return cat;
  return 'other';
}

/** Which tier answered: the user's own earlier items, the shared cache, or a live Open Food Facts call. */
export type LookupSource = 'my_items' | 'cache' | 'openfoodfacts';

export type BarcodeLookup =
  | { found: true; cached: boolean; source: LookupSource; product: BarcodeProduct }
  | { found: false; barcode: string };

export class BarcodeService {
  constructor(
    private repo: Repository,
    private fetchFn: FetchLike,
    private opts: { baseUrl: string; userAgent: string; timeoutMs: number },
  ) {}

  /**
   * Lookup order (ADR-010, ADR-029):
   * 1. the user's own earlier items with this barcode — their own corrected name/category win,
   *    and products that Open Food Facts does not know are found again after one manual entry;
   * 2. the shared product cache;
   * 3. Open Food Facts.
   * Not-found keeps the barcode for manual entry.
   */
  async lookup(code: string, userId?: string): Promise<BarcodeLookup> {
    if (!isValidGtin(code)) throw new AppError(400, 'INVALID_BARCODE', 'Not a valid EAN/UPC barcode');
    if (userId) {
      const [mine] = await this.repo.findItemsByBarcode(userId, code);
      if (mine) {
        return {
          found: true,
          cached: true,
          source: 'my_items',
          product: {
            barcode: code,
            name: mine.name,
            brand: mine.brand,
            category: mine.category,
            zone: mine.zone,
            unit: mine.unit,
            source: 'my_items',
            fetchedAt: mine.updatedAt,
          },
        };
      }
    }
    const cached = await this.repo.getBarcode(code);
    if (cached) return { found: true, cached: true, source: 'cache', product: cached };

    const url = `${this.opts.baseUrl}/api/v2/product/${code}.json?fields=product_name,product_name_en,brands,categories_tags`;
    let res: Response;
    try {
      res = await this.fetchFn(url, {
        headers: { 'User-Agent': this.opts.userAgent, Accept: 'application/json' },
        signal: AbortSignal.timeout(this.opts.timeoutMs),
      });
    } catch {
      throw new AppError(502, 'LOOKUP_UNAVAILABLE', 'Product lookup service is unavailable. Enter details manually.', { barcode: code });
    }
    if (res.status === 404) return { found: false, barcode: code };
    if (!res.ok) {
      throw new AppError(502, 'LOOKUP_UNAVAILABLE', 'Product lookup failed. Enter details manually.', { barcode: code });
    }
    const body = (await res.json().catch(() => null)) as
      | { status?: number; product?: { product_name?: string; product_name_en?: string; brands?: string; categories_tags?: string[] } }
      | null;
    const p = body?.product;
    const name = (p?.product_name_en || p?.product_name || '').trim();
    if (!body || body.status === 0 || !p || !name) return { found: false, barcode: code };

    const product: BarcodeProduct = {
      barcode: code,
      name: name.slice(0, 80),
      brand: p.brands?.split(',')[0]?.trim().slice(0, 80) || undefined,
      category: mapOffCategory(p.categories_tags),
      source: 'openfoodfacts',
      fetchedAt: new Date().toISOString(),
    };
    await this.repo.putBarcode(product);
    return { found: true, cached: false, source: 'openfoodfacts', product };
  }
}
