import type { Allergen, Diet } from './constants.js';

/**
 * Rule-based post-check for AI recipes (ADR-009, FR-F6-05).
 * The model is told the constraints in the prompt, but we never trust that alone:
 * every ingredient name is matched against keyword lists after Zod validation.
 *
 * - "violation": an ingredient clearly conflicts → the recipe is removed.
 * - "uncertain": the ingredient may conflict depending on the product (e.g. "sauce",
 *   "broth", meat under a halal diet) → the recipe is kept but flagged
 *   "Please verify" for the user.
 *
 * Keyword matching is a deliberate, explainable simplification. It cannot guarantee
 * that every recipe is suitable; limited-test results must not be read as a safety guarantee.
 */

type Rule = { violation: string[]; uncertain: string[] };

const MEAT = ['beef', 'pork', 'chicken', 'lamb', 'mutton', 'goat', 'veal', 'turkey', 'duck', 'bacon', 'ham', 'sausage', 'salami', 'pepperoni', 'prosciutto', 'chorizo', 'mince', 'steak', 'meatball'];
const SEAFOOD_FISH = ['fish', 'salmon', 'tuna', 'cod', 'tilapia', 'sardine', 'anchovy', 'mackerel', 'trout', 'haddock', 'pollock', 'bass', 'snapper', 'catfish'];
const SHELLFISH = ['shrimp', 'prawn', 'crab', 'lobster', 'clam', 'mussel', 'oyster', 'scallop', 'squid', 'calamari', 'octopus', 'crayfish'];
const DAIRY = ['milk', 'cheese', 'cheesy', 'butter', 'cream', 'yogurt', 'yoghurt', 'ghee', 'whey', 'casein', 'paneer', 'mozzarella', 'parmesan', 'cheddar', 'feta', 'ricotta', 'custard'];
const EGGS = ['egg', 'mayonnaise', 'mayo', 'meringue', 'aioli'];
const GLUTEN = ['wheat', 'flour', 'bread', 'pasta', 'spaghetti', 'noodle', 'couscous', 'barley', 'rye', 'semolina', 'bulgur', 'breadcrumb', 'cracker', 'tortilla', 'seitan', 'udon', 'ramen', 'pastry', 'dumpling wrapper'];
const PEANUTS = ['peanut'];
const TREE_NUTS = ['almond', 'cashew', 'walnut', 'pecan', 'pistachio', 'hazelnut', 'macadamia', 'brazil nut', 'pine nut'];
const SOY = ['soy', 'soya', 'tofu', 'tempeh', 'edamame', 'miso'];
const SESAME = ['sesame', 'tahini'];
const HIGH_CARB = ['rice', 'pasta', 'spaghetti', 'noodle', 'bread', 'potato', 'sugar', 'flour', 'tortilla', 'couscous', 'oat', 'corn', 'honey', 'syrup', 'cereal', 'bun', 'bagel'];
const OTHER_ANIMAL = ['gelatin', 'gelatine', 'lard', 'honey', 'anchovy', 'fish sauce', 'oyster sauce', 'stock', 'broth'];

const ALLERGEN_RULES: Record<Allergen, Rule> = {
  peanuts: { violation: PEANUTS, uncertain: ['satay', 'nut', 'praline', 'mixed nuts'] },
  tree_nuts: { violation: TREE_NUTS, uncertain: ['nut', 'pesto', 'praline', 'marzipan', 'nougat'] },
  dairy: { violation: DAIRY, uncertain: ['chocolate', 'pesto', 'bechamel', 'margarine'] },
  eggs: { violation: EGGS, uncertain: ['egg noodle', 'fresh pasta', 'batter', 'pastry'] },
  gluten: { violation: GLUTEN, uncertain: ['soy sauce', 'oat', 'beer', 'malt', 'stock', 'broth', 'sauce', 'seasoning'] },
  soy: { violation: SOY, uncertain: ['vegetable oil', 'sauce', 'seasoning', 'stock cube'] },
  fish: { violation: [...SEAFOOD_FISH, 'fish sauce'], uncertain: ['worcestershire', 'caesar', 'stock', 'dashi'] },
  shellfish: { violation: [...SHELLFISH, 'oyster sauce'], uncertain: ['seafood', 'shrimp paste', 'fish sauce', 'stock'] },
  sesame: { violation: SESAME, uncertain: ['hummus', 'seed', 'bun', 'dressing'] },
};

const DIET_RULES: Record<Diet, Rule> = {
  vegetarian: {
    violation: [...MEAT, ...SEAFOOD_FISH, ...SHELLFISH, 'gelatin', 'gelatine', 'lard', 'fish sauce', 'oyster sauce', 'chicken stock', 'beef stock'],
    uncertain: ['stock', 'broth', 'parmesan', 'worcestershire', 'rennet'],
  },
  vegan: {
    violation: [...MEAT, ...SEAFOOD_FISH, ...SHELLFISH, ...DAIRY, ...EGGS, ...OTHER_ANIMAL],
    uncertain: ['sauce', 'chocolate', 'margarine', 'pastry', 'bread', 'noodle', 'wine'],
  },
  halal: {
    violation: ['pork', 'bacon', 'ham', 'lard', 'prosciutto', 'pepperoni', 'salami', 'chorizo', 'gelatin', 'gelatine', 'wine', 'beer', 'rum', 'brandy', 'sake', 'mirin', 'liqueur', 'alcohol'],
    uncertain: ['beef', 'chicken', 'lamb', 'mutton', 'goat', 'turkey', 'duck', 'veal', 'sausage', 'mince', 'steak', 'meatball', 'stock', 'broth', 'vanilla extract'],
  },
  low_carb: {
    violation: HIGH_CARB,
    uncertain: ['bean', 'lentil', 'chickpea', 'carrot', 'sauce', 'ketchup', 'fruit', 'banana'],
  },
};

const LABELS: Record<Allergen | Diet, string> = {
  peanuts: 'peanut allergy',
  tree_nuts: 'tree-nut allergy',
  dairy: 'dairy allergy',
  eggs: 'egg allergy',
  gluten: 'gluten restriction',
  soy: 'soy allergy',
  fish: 'fish allergy',
  shellfish: 'shellfish allergy',
  sesame: 'sesame allergy',
  vegetarian: 'vegetarian diet',
  vegan: 'vegan diet',
  halal: 'halal diet',
  low_carb: 'low-carb diet',
};

const PLANT_DAIRY = '(dairy[- ]free|non[- ]dairy|vegan|plant[- ]based|(oat|almond|soy|coconut|rice|cashew) (milk|yogurt|yoghurt|cream|cheese|butter)|(peanut|nut|almond|cashew|cocoa|apple) butter|coconut cream)';

/**
 * Ingredient names that explicitly say they are free of the constrained thing,
 * e.g. "oat milk" is not a dairy violation. Only applies to the listed constraint,
 * so "almond milk" is still a tree-nut violation.
 */
const FREE_FROM: Partial<Record<Allergen | Diet, RegExp>> = {
  dairy: new RegExp(PLANT_DAIRY),
  eggs: /(egg[- ]?free|eggless|vegan)/,
  gluten: /(gluten[- ]free|rice flour|rice noodle|corn tortilla|almond flour|coconut flour|buckwheat)/,
  vegetarian: /(vegetarian|vegetable (stock|broth)|plant[- ]based|meatless|veggie|vegan)/,
  vegan: new RegExp(`${PLANT_DAIRY}|egg[- ]?free|eggless|vegetable (stock|broth)|plant[- ]based|meatless`),
  low_carb: /(cauliflower rice|low[- ]carb|sugar[- ]free|zucchini noodle|konjac)/,
};

function matches(name: string, keyword: string): boolean {
  // word-ish match so that "eggplant" does not match "egg" and "butternut" is handled below
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z])${escaped}(e?s)?([^a-z]|$)`).test(name);
}

export interface ConstraintFinding {
  ingredient: string;
  constraint: Allergen | Diet;
  label: string;
  level: 'violation' | 'uncertain';
  /** The rule word that matched, e.g. "cheese". */
  keyword: string;
}

export function checkIngredients(
  ingredientNames: string[],
  constraints: { allergies: Allergen[]; diets: Diet[] },
): ConstraintFinding[] {
  const findings: ConstraintFinding[] = [];
  const rules: [Allergen | Diet, Rule][] = [
    ...constraints.allergies.map((a) => [a, ALLERGEN_RULES[a]] as [Allergen, Rule]),
    ...constraints.diets.map((d) => [d, DIET_RULES[d]] as [Diet, Rule]),
  ];
  for (const raw of ingredientNames) {
    const name = raw.toLowerCase().trim();
    if (!name) continue;
    for (const [constraint, rule] of rules) {
      // Explicit free-from wording ("oat milk", "vegetable broth") clears only this constraint.
      if (FREE_FROM[constraint]?.test(name)) continue;
      const hit = rule.violation.find((k) => matches(name, k));
      if (hit) {
        findings.push({ ingredient: raw, constraint, label: LABELS[constraint], level: 'violation', keyword: hit });
        continue;
      }
      const maybe = rule.uncertain.find((k) => matches(name, k));
      if (maybe) {
        findings.push({ ingredient: raw, constraint, label: LABELS[constraint], level: 'uncertain', keyword: maybe });
      }
    }
  }
  return findings;
}

/** Words that are also cooking verbs ("mince the garlic"), ignored in free-text steps. */
const STEP_AMBIGUOUS = new Set(['mince']);

/**
 * Full-recipe check used by the recipe service and the Track 2 benchmark (FR-F6-05, ADR-035).
 * Names (ingredients, missing items, substitutes) get the full check. Title and steps only count
 * clear violations, and a step word is ignored when it only refers to an ingredient that already
 * passed by its full name ("Add the noodles" when the ingredient is "rice noodles").
 * First real run (2026-12-18) showed both false positives before this rule.
 */
export function checkRecipe(
  r: { title: string; ingredients: { name: string }[]; missingIngredients: string[]; substitutions: { substitute: string }[]; steps: string[] },
  constraints: { allergies: Allergen[]; diets: Diet[] },
): { violations: ConstraintFinding[]; uncertain: ConstraintFinding[] } {
  const names = [...r.ingredients.map((i) => i.name), ...r.missingIngredients, ...r.substitutions.map((s) => s.substitute)];
  const nameFindings = checkIngredients(names, constraints);
  const lowerNames = names.map((n) => n.toLowerCase());
  const textFindings = checkIngredients([r.title, ...r.steps], constraints).filter(
    (f) => f.level === 'violation' && !STEP_AMBIGUOUS.has(f.keyword) && !lowerNames.some((n) => matches(n, f.keyword)),
  );
  return {
    violations: [...nameFindings.filter((f) => f.level === 'violation'), ...textFindings],
    uncertain: nameFindings.filter((f) => f.level === 'uncertain'),
  };
}
