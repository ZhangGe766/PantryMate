import { toModelSchema } from '../ai/modelSchema.js';
import { z } from 'zod';
import type { AiProvider } from '../ai/provider.js';
import { checkIngredients } from '../domain/dietRules.js';
import type { AiLogger } from '../lib/aiLog.js';
import { AppError } from '../lib/errors.js';
import { newId } from '../lib/ids.js';
import { AiRecipeResponseSchema, type AiRecipe, type Profile, type Recipe, type RecipeRequest } from '../schemas/index.js';
import { callAi } from './aiCall.js';
import type { InventoryService, ItemView, ProfileService } from './inventory.js';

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

export function buildRecipePrompt(ingredients: PromptIngredient[], profile: Profile, count: number): string {
  const lines = ingredients.map((i) => {
    const tag = i.daysLeft == null ? 'on hand' : i.daysLeft === 0 ? 'EXPIRING TODAY' : i.expiring ? `EXPIRING in ${i.daysLeft} day(s)` : `${i.daysLeft} days left`;
    return `- ${i.name} (${tag})`;
  });
  const constraints = [...profile.allergies, ...profile.diets].map((c) => `- ${LABEL[c] ?? c}`);
  return `You are a practical home-cooking assistant for students and home cooks.
Suggest ${count} simple recipes using the user's available ingredients.

Available ingredients:
${lines.join('\n')}

HARD constraints — never include any ingredient that conflicts with these (also not in substitutions):
${constraints.length ? constraints.join('\n') : '- none'}

Rules:
- Prioritise ingredients marked EXPIRING; every recipe should use at least one of them if any exist.
- Use mainly the available ingredients. List anything else under missingIngredients.
- usesInventory: exact names from the available list that the recipe uses. usesExpiring: the EXPIRING ones among them.
- rationale: one sentence such as "Uses your expiring tomatoes and spinach".
- Give simple substitutions for missing ingredients where possible.
- Steps: short, clear, numbered order, no timers needed.
- Do not claim the food or recipe is "safe"; do not give food-safety judgements.
Respond with JSON only matching the schema.`;
}

/** Case-insensitive, plural-tolerant name match used for inventory grounding. */
export function sameIngredient(a: string, b: string): boolean {
  const norm = (s: string) => s.toLowerCase().trim().replace(/(es|s)$/, '');
  const x = norm(a);
  const y = norm(b);
  return x === y || x.includes(y) || y.includes(x);
}

export function postProcessRecipe(
  r: AiRecipe,
  available: { name: string; itemId?: string }[],
  profile: Profile,
  source: 'gemini' | 'mock',
): { recipe: Recipe | null; rejectedFor: string[] } {
  const names = [
    ...r.ingredients.map((i) => i.name),
    ...r.missingIngredients,
    ...r.substitutions.map((s) => s.substitute),
  ];
  const findings = checkIngredients(names, { allergies: profile.allergies, diets: profile.diets });
  const violations = findings.filter((f) => f.level === 'violation');
  if (violations.length) {
    return { recipe: null, rejectedFor: violations.map((v) => `${v.ingredient} (${v.label})`) };
  }
  const uncertain = findings.filter((f) => f.level === 'uncertain');
  const inventoryMatches = r.usesInventory
    .map((n) => {
      const hit = available.find((a) => a.itemId && sameIngredient(a.name, n));
      return hit ? { name: hit.name, itemId: hit.itemId! } : null;
    })
    .filter((m): m is { name: string; itemId: string } => m !== null);
  return {
    recipe: {
      ...r,
      id: newId(),
      inventoryMatches,
      needsVerification: uncertain.length > 0,
      verificationNotes: [...new Set(uncertain.map((u) => `Check "${u.ingredient}" for your ${u.label}.`))],
      source,
    },
    rejectedFor: [],
  };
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
    // Expired items are excluded: we recommend using food *before* it expires.
    const usable = selected.filter((i) => i.urgency !== 'expired');
    const excludedExpired = selected.filter((i) => i.urgency === 'expired').map((i) => i.name);

    const ingredients: PromptIngredient[] = [
      ...usable
        .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99))
        .map((i) => ({ name: i.name, daysLeft: i.daysLeft, expiring: i.urgency === 'expiring_soon' })),
      ...req.confirmedIngredients.map((c) => ({ name: c.name, daysLeft: null, expiring: false })),
    ];
    if (!ingredients.length) {
      throw new AppError(400, 'NO_USABLE_INGREDIENTS', 'All selected items are expired. Choose items that have not expired.');
    }
    const prompt = buildRecipePrompt(ingredients, profile, req.count);
    const { value, strictValid, latencyMs } = await callAi({
      kind: 'recipes',
      provider: this.provider,
      log: this.log,
      timeoutMs: this.timeoutMs,
      strict: AiRecipeResponseSchema,
      lenient: AiRecipeResponseSchema,
      countOf: (v) => v.recipes.length,
      invoke: (signal) => this.provider.generate(prompt, RESPONSE_SCHEMA, signal),
    });

    const available = [
      ...usable.map((i) => ({ name: i.name, itemId: i.id })),
      ...req.confirmedIngredients.map((c) => ({ name: c.name })),
    ];
    const recipes: Recipe[] = [];
    const rejected: { title: string; reasons: string[] }[] = [];
    for (const r of value.recipes) {
      const out = postProcessRecipe(r, available, profile, this.provider.name);
      if (out.recipe) recipes.push(out.recipe);
      else rejected.push({ title: r.title, reasons: out.rejectedFor });
    }
    // Expiring-first: recipes that use more expiring items are shown first.
    recipes.sort((a, b) => b.usesExpiring.length - a.usesExpiring.length);
    return {
      recipes,
      rejectedCount: rejected.length,
      rejected,
      excludedExpired,
      source: this.provider.name,
      model: this.provider.model,
      latencyMs,
      strictValid,
      disclaimer: 'AI suggestions. Check ingredient labels for allergens and inspect food before cooking.',
    };
  }
}
