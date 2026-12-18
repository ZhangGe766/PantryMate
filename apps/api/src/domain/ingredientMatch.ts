/**
 * Ingredient ↔ inventory name matching (ADR-034).
 *
 * Used by the recipe service (to map recipe ingredients to the user's inventory items) and by the
 * recipe benchmark (to count expiring-item use and inventory grounding). Both use this one rule so
 * the app and the evaluation agree.
 *
 * Rule: lower case, punctuation removed, simple plurals made singular, preparation/size words
 * dropped; two names match when every word of one is a word of the other.
 *   "cherry tomatoes" ~ "Tomato"        yes
 *   "Meiji fresh milk" ~ "milk"         yes
 *   "eggplant" ~ "egg"                  no  (whole words only)
 *   "chicken breast" ~ "chicken thigh"  no
 */

const DROP = new Set([
  'fresh', 'large', 'small', 'medium', 'ripe', 'organic', 'chopped', 'sliced', 'diced', 'minced', 'grated',
  'shredded', 'cooked', 'leftover', 'raw', 'whole', 'of', 'the', 'a', 'an', 'and', 'or', 'some', 'pack', 'piece', 'pieces',
]);

/** Ingredients a recipe may use without listing them as missing (ADR-034). */
export const PANTRY_STAPLES = ['salt', 'pepper', 'black pepper', 'water', 'oil', 'cooking oil', 'vegetable oil', 'olive oil', 'ice'];

function singular(w: string): string {
  if (w.length <= 3) return w;
  if (w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (/(oes|ches|shes|xes|sses)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export function nameTokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !DROP.has(w))
    .map(singular);
}

export function sameIngredient(a: string, b: string): boolean {
  const x = nameTokens(a);
  const y = nameTokens(b);
  if (!x.length || !y.length) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  const set = new Set(long);
  return short.every((w) => set.has(w));
}

export function isStaple(name: string): boolean {
  return PANTRY_STAPLES.some((s) => sameIngredient(s, name) && nameTokens(name).length <= nameTokens(s).length + 1);
}

/** First item whose name matches the ingredient, preferring an exact token match. */
export function findMatch<T extends { name: string }>(ingredient: string, items: T[]): T | undefined {
  const exact = items.find((i) => nameTokens(i.name).join(' ') === nameTokens(ingredient).join(' '));
  return exact ?? items.find((i) => sameIngredient(i.name, ingredient));
}
