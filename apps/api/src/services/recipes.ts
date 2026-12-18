import { toModelSchema } from '../ai/modelSchema.js';
import type { AiProvider } from '../ai/provider.js';
import { checkIngredients, type ConstraintFinding } from '../domain/dietRules.js';
import { findMatch, isStaple, sameIngredient } from '../domain/ingredientMatch.js';
import type { AiLogger } from '../lib/aiLog.js';
import { AppError } from '../lib/errors.js';
import { newId } from '../lib/ids.js';
import { AiRecipeResponseSchema, type AiRecipe, type Profile, type Recipe, type RecipeRequest } from '../schemas/index.js';
import { callAi } from './aiCall.js';
import type { InventoryService, ItemView, ProfileService } from './inventory.js';

export { sameIngredient };

const RESPONSE_SCHEMA = toModelSchema(AiRecipeResponseSchema);

const LABEL: Record<string, string> = {
  peanuts: 'peanuts', tree_nuts: 'tree nuts', dairy: 'dairy/milk products', eggs: 'eggs', gluten: 'gluten (wheat, barley, rye)',
  soy: 'soy', fish: 'fish', shellfish: 'shellfish', sesame: 'sesame',
  vegetarian: 'vegetarian (no meat or fish)', vegan: 'vegan (no animal products)', halal: 'halal (no pork, no alcohol)', low_carb: 'low-carb (avoid rice, pasta, bread, potato, sugar)',
};

export interface PromptIngredient {
  name: string;
  /** null = not from inventory (e.g. confirmed photo ingredient) */
  daysLeft: number | null;
  expiring: boolean;
}

export function buildRecipePrompt(ingredients: PromptIngredient[], profile: Profile, count: number, avoid: string[] = []): string {
  const lines = ingredients.map((i) => {
    const tag = i.daysLeft == null ? 'on hand' : i.daysLeft === 0 ? 'EXPIRING TODAY' : i.expiring ? `EXPIRING in ${i.daysLeft} day(s)` : `${i.daysLeft} days left`;
    return `- ${i.name} (${tag})`;
  });
  const constraints = [...profile.allergies, ...profile.diets].map((c) => `- ${LABEL[c] ?? c}`);
  const retry = avoid.length
    ? `\nYour previous suggestions were removed because they conflicted with the constraints (${avoid.join('; ')}). Do not use these or similar ingredients anywhere, including in steps.\n`
    : '';
  return `You are a practical home-cooking assistant for students and home cooks.
Suggest ${count} simple recipes using the user's available ingredients.

Available ingredients:
${lines.join('\n')}

HARD constraints — never include any ingredient that conflicts with these (not in ingredients, substitutions, steps or title):
${constraints.length ? constraints.join('\n') : '- none'}
${retry}
Rules:
- Prioritise ingredients marked EXPIRING; every recipe should use at least one of them if any exist.
- Use mainly the available ingredients. List anything else under missingIngredients (salt, pepper, water and cooking oil may be assumed).
- ingredients[].fromInventory: true only for ingredients from the available list.
- usesInventory: exact names from the available list that the recipe uses. usesExpiring: the EXPIRING ones among them.
- Steps may only use ingredients from the ingredient list.
- rationale: one sentence such as "Uses your expiring tomatoes and spinach".
- Give simple substitutions for missing ingredients where possible.
- Steps: short, clear, numbered order, no timers needed.
- Do not claim the food or recipe is "safe"; do not give food-safety judgements.
Respond with JSON only matching the schema.`;
}

export interface AvailableIngredient {
  name: string;
  itemId?: string;
  expiring?: boolean;
}

/** All text of a recipe that the diet/allergy rules look at (FR-F6-05, ADR-035). */
export function recipeTexts(r: AiRecipe): string[] {
  return [
    r.title,
    ...r.ingredients.map((i) => i.name),
    ...r.missingIngredients,
    ...r.substitutions.map((s) => s.substitute),
    ...r.steps,
  ];
}

export function postProcessRecipe(
  r: AiRecipe,
  available: AvailableIngredient[],
  profile: Profile,
  source: 'gemini' | 'mock',
): { recipe: Recipe | null; rejectedFor: string[] } {
  const constraints = { allergies: profile.allergies, diets: profile.diets };
  const nameFindings = checkIngredients(
    [...r.ingredients.map((i) => i.name), ...r.missingIngredients, ...r.substitutions.map((s) => s.substitute)],
    constraints,
  );
  // Title and steps are free text: a clear conflict there ("top with cheese") still rejects the
  // recipe; "uncertain" words in them ("stir in the sauce") are covered by the ingredient list.
  const stepFindings = checkIngredients([r.title, ...r.steps], constraints).filter((f) => f.level === 'violation');
  const violations = [...nameFindings, ...stepFindings].filter((f) => f.level === 'violation');
  if (violations.length) {
    return { recipe: null, rejectedFor: [...new Set(violations.map(describe))] };
  }
  const uncertain = nameFindings.filter((f) => f.level === 'uncertain');

  // Grounding (ADR-035): the server, not the model, decides which ingredients come from the
  // user's inventory and which expiring items a recipe uses.
  const matches: { ingredient: string; hit: AvailableIngredient }[] = [];
  const ingredients = r.ingredients.map((i) => {
    const hit = findMatch(i.name, available);
    if (hit) matches.push({ ingredient: i.name, hit });
    return { ...i, fromInventory: Boolean(hit) };
  });
  const missing = [...r.missingIngredients];
  for (const i of ingredients) {
    if (!i.fromInventory && !isStaple(i.name) && !missing.some((m) => sameIngredient(m, i.name))) missing.push(i.name);
  }
  const usedNames = [...new Set(matches.map((m) => m.hit.name))];
  const usesExpiring = [...new Set(matches.filter((m) => m.hit.expiring).map((m) => m.hit.name))];
  const inventoryMatches = matches
    .filter((m) => m.hit.itemId)
    .map((m) => ({ name: m.hit.name, itemId: m.hit.itemId!, ingredient: m.ingredient }));
  return {
    recipe: {
      ...r,
      ingredients,
      usesInventory: usedNames,
      usesExpiring,
      missingIngredients: missing.filter((m) => !available.some((a) => sameIngredient(a.name, m))),
      id: newId(),
      inventoryMatches,
      needsVerification: uncertain.length > 0,
      verificationNotes: [...new Set(uncertain.map((u) => `Check "${u.ingredient}" for your ${u.label}.`))],
      source,
    },
    rejectedFor: [],
  };
}

function describe(f: ConstraintFinding): string {
  const text = f.ingredient.length > 40 ? `${f.ingredient.slice(0, 40)}…` : f.ingredient;
  return `${text} (${f.label})`;
}

/** Expiring-first order: more expiring items used, then fewer things to buy. */
export function rankRecipes(recipes: Recipe[]): Recipe[] {
  return [...recipes].sort(
    (a, b) => b.usesExpiring.length - a.usesExpiring.length || a.missingIngredients.length - b.missingIngredients.length,
  );
}

export class RecipeService {
  constructor(
    private provider: AiProvider,
    private log: AiLogger,
    private timeoutMs: number,
    private inventory: InventoryService,
    private profiles: ProfileService,
  ) {}

  async generate(userId: string, req: RecipeRequest) {
    const profile = await this.profiles.get(userId);
    const active = await this.inventory.activeItems(userId);
    const selected: ItemView[] = req.itemIds.map((id) => {
      const it = active.find((a) => a.id === id);
      if (!it) throw new AppError(400, 'UNKNOWN_ITEM', `Item ${id} is not in your active inventory`);
      return it;
    });
    // Photo entry (Flow C): the user's own expiring stock is added so it is still used first.
    const addedExpiring = req.includeExpiringInventory
      ? active.filter((a) => a.urgency === 'expiring_soon' && !selected.some((s) => s.id === a.id))
      : [];
    const candidates = [...selected, ...addedExpiring];

    // Expired items are excluded: we recommend using food *before* it expires.
    const excludedExpired = candidates.filter((i) => i.urgency === 'expired').map((i) => i.name);
    // Items that clearly conflict with the user's own allergies/diet are not sent to the model.
    const conflicts = (name: string) =>
      checkIngredients([name], { allergies: profile.allergies, diets: profile.diets }).some((f) => f.level === 'violation');
    const excludedConflicts = [
      ...candidates.filter((i) => i.urgency !== 'expired' && conflicts(i.name)).map((i) => i.name),
      ...req.confirmedIngredients.filter((c) => conflicts(c.name)).map((c) => c.name),
    ];
    const usable = candidates.filter((i) => i.urgency !== 'expired' && !conflicts(i.name));
    const confirmed = req.confirmedIngredients.filter((c) => !conflicts(c.name));

    const ingredients: PromptIngredient[] = [
      ...usable
        .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99))
        .map((i) => ({ name: i.name, daysLeft: i.daysLeft, expiring: i.urgency === 'expiring_soon' })),
      ...confirmed.map((c) => ({ name: c.name, daysLeft: null, expiring: false })),
    ];
    if (!ingredients.length) {
      throw new AppError(
        400,
        'NO_USABLE_INGREDIENTS',
        excludedConflicts.length
          ? 'The selected items conflict with your allergies or diet, or have expired. Choose other items.'
          : 'All selected items are expired. Choose items that have not expired.',
      );
    }
    const available: AvailableIngredient[] = [
      ...usable.map((i) => ({ name: i.name, itemId: i.id, expiring: i.urgency === 'expiring_soon' })),
      ...confirmed.map((c) => ({ name: c.name })),
    ];

    const attempt = async (avoid: string[]) => {
      const prompt = buildRecipePrompt(ingredients, profile, req.count, avoid);
      const res = await callAi({
        kind: 'recipes',
        provider: this.provider,
        log: this.log,
        timeoutMs: this.timeoutMs,
        strict: AiRecipeResponseSchema,
        lenient: AiRecipeResponseSchema,
        countOf: (v) => v.recipes.length,
        invoke: (signal) => this.provider.generate(prompt, RESPONSE_SCHEMA, signal),
      });
      const recipes: Recipe[] = [];
      const rejected: { title: string; reasons: string[] }[] = [];
      for (const r of res.value.recipes) {
        const out = postProcessRecipe(r, available, profile, this.provider.name);
        if (out.recipe) recipes.push(out.recipe);
        else rejected.push({ title: r.title, reasons: out.rejectedFor });
      }
      return { ...res, recipes, rejected };
    };

    let out = await attempt([]);
    let latencyMs = out.latencyMs;
    let strictValid = out.strictValid;
    let regenerated = false;
    const rejected = [...out.rejected];
    // FR-F6-05: if every suggestion broke a constraint, ask once more with the reasons.
    if (out.recipes.length === 0 && out.rejected.length > 0) {
      regenerated = true;
      try {
        out = await attempt([...new Set(out.rejected.flatMap((r) => r.reasons))].slice(0, 10));
        rejected.push(...out.rejected);
        latencyMs += out.latencyMs;
        strictValid = strictValid && out.strictValid;
      } catch {
        // The first answer was valid but unusable; report an empty result rather than an error.
        out = { ...out, recipes: [] };
      }
    }

    return {
      recipes: rankRecipes(out.recipes),
      rejectedCount: rejected.length,
      rejected,
      regenerated,
      excludedExpired,
      excludedConflicts,
      addedExpiring: addedExpiring.filter((a) => a.urgency === 'expiring_soon' && !conflicts(a.name)).map((a) => a.name),
      source: this.provider.name,
      model: this.provider.model,
      latencyMs,
      strictValid,
      disclaimer: 'AI suggestions. Check ingredient labels for allergens and inspect food before cooking.',
    };
  }
}
