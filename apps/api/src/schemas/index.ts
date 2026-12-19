import { z } from 'zod';
import { ALLERGENS, CATEGORIES, DIETS, EXPIRY_SOURCES, ITEM_STATUSES, STORAGE_ZONES } from '../domain/constants.js';
import { isIsoDate, isValidTimeZone } from '../domain/urgency.js';

export const IsoDate = z.string().refine(isIsoDate, 'Expected a real date in YYYY-MM-DD format');
export const TimeZone = z.string().refine(isValidTimeZone, 'Expected an IANA time zone, e.g. Asia/Bangkok');

export const CategorySchema = z.enum(CATEGORIES);
export const ZoneSchema = z.enum(STORAGE_ZONES);

/* ---------- F1 profile ---------- */
const ProfileFields = {
  displayName: z.string().trim().max(60),
  allergies: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length),
  diets: z.array(z.enum(DIETS)).max(DIETS.length),
  timezone: TimeZone,
  notifyLeadDays: z.number().int().min(0).max(14),
  notifyOnExpiryDay: z.boolean(),
  /** Local hour of day (0–23) at which reminders fire. */
  notifyHour: z.number().int().min(0).max(23),
};

export const ProfileSchema = z.object({
  displayName: ProfileFields.displayName.default(''),
  allergies: ProfileFields.allergies.default([]),
  diets: ProfileFields.diets.default([]),
  timezone: ProfileFields.timezone.default('Asia/Bangkok'),
  notifyLeadDays: ProfileFields.notifyLeadDays.default(3),
  notifyOnExpiryDay: ProfileFields.notifyOnExpiryDay.default(true),
  notifyHour: ProfileFields.notifyHour.default(9),
});
export type Profile = z.infer<typeof ProfileSchema>;
/** PUT body: partial and *without defaults*, so omitted fields keep their stored value. */
export const ProfileUpdateSchema = z.object(ProfileFields).partial().strict();

/* ---------- F2 inventory ---------- */
const Barcode = z.string().regex(/^\d{8}$|^\d{12,14}$/, 'Barcode must be 8, 12, 13 or 14 digits');

const ItemFields = {
  name: z.string().trim().min(1).max(80),
  category: CategorySchema,
  quantity: z.number().positive().max(10_000),
  unit: z.string().trim().min(1).max(20),
  zone: ZoneSchema,
  /** User-confirmed expiry date (FR-F3-01). */
  expiryDate: IsoDate,
  expirySource: z.enum(EXPIRY_SOURCES),
  brand: z.string().trim().max(80).optional(),
  barcode: Barcode.optional(),
  notes: z.string().trim().max(300).optional(),
};

export const ItemCreateSchema = z
  .object({ ...ItemFields, unit: ItemFields.unit.default('pcs'), expirySource: ItemFields.expirySource.default('manual') })
  .strict();
export type ItemCreate = z.infer<typeof ItemCreateSchema>;

/** PATCH body: every field optional and *no defaults*, so omitted fields are never overwritten. */
export const ItemUpdateSchema = z
  .object(ItemFields)
  .partial()
  .extend({ status: z.enum(ITEM_STATUSES).optional() })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'At least one field is required');
export type ItemUpdate = z.infer<typeof ItemUpdateSchema>;

export const ItemListQuerySchema = z.object({
  status: z.enum([...ITEM_STATUSES, 'all']).default('active'),
  zone: ZoneSchema.optional(),
  /** Optional override of the user's local date, mainly for tests / evaluation. */
  today: IsoDate.optional(),
});

export const ReferenceQuerySchema = z.object({
  category: CategorySchema,
  zone: ZoneSchema,
  /** Item name, used to find the matching USDA FoodKeeper product (ADR-030). */
  name: z.string().trim().max(80).optional(),
  from: IsoDate.optional(),
});

/* ---------- F5 AI recognition output ---------- */
export const RecognizedItemStrict = z
  .object({
    name: z.string().trim().min(1).max(60),
    category: CategorySchema,
    confidence: z.number().min(0).max(1).optional(),
  })
  .strict();
export const RecognitionStrictSchema = z.object({ items: z.array(RecognizedItemStrict).max(20) }).strict();
export type RecognitionResult = z.infer<typeof RecognitionStrictSchema>;

/** Lenient variant: accepts unknown/oddly-cased categories and maps them to "other". */
export const RecognitionLenientSchema = z.object({
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        category: z
          .string()
          .transform((c) => c.trim().toLowerCase().replace(/[\s&/-]+/g, '_'))
          .pipe(CategorySchema.catch('other')),
        confidence: z.number().min(0).max(1).optional().catch(undefined),
      }),
    )
    .max(20),
});

/* ---------- F6 AI recipe output ---------- */
export const AiRecipeSchema = z.object({
  title: z.string().trim().min(1).max(120),
  rationale: z.string().trim().min(1).max(400),
  estimatedMinutes: z.number().int().min(1).max(600),
  servings: z.number().int().min(1).max(12),
  ingredients: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        quantity: z.string().trim().max(40),
        fromInventory: z.boolean(),
      }),
    )
    .min(1)
    .max(30),
  usesInventory: z.array(z.string().trim().min(1)).max(30),
  usesExpiring: z.array(z.string().trim().min(1)).max(30),
  missingIngredients: z.array(z.string().trim().min(1)).max(30),
  substitutions: z.array(z.object({ ingredient: z.string().min(1), substitute: z.string().min(1) })).max(20),
  steps: z.array(z.string().trim().min(1).max(500)).min(1).max(20),
});
export type AiRecipe = z.infer<typeof AiRecipeSchema>;
export const AiRecipeResponseSchema = z.object({ recipes: z.array(AiRecipeSchema).max(5) });

/* ---------- F6 request bodies ---------- */
export const ConfirmedIngredientSchema = z.object({
  name: z.string().trim().min(1).max(60),
  category: CategorySchema.optional(),
});

export const RecipeRequestSchema = z
  .object({
    /** Entry 1: selected inventory items. */
    itemIds: z.array(z.string().min(1)).max(30).default([]),
    /** Entry 2: ingredients confirmed by the user after photo recognition. */
    confirmedIngredients: z.array(ConfirmedIngredientSchema).max(20).default([]),
    count: z.number().int().min(1).max(5).default(3),
    /** Photo entry (Flow C): also use the user's Expiring Soon inventory items. */
    includeExpiringInventory: z.boolean().default(false),
  })
  .strict()
  .refine((v) => v.itemIds.length + v.confirmedIngredients.length > 0, 'Select at least one ingredient');
export type RecipeRequest = z.infer<typeof RecipeRequestSchema>;

/** A recipe as returned to the app (AI output + server-side checks). */
export const RecipeSchema = AiRecipeSchema.extend({
  id: z.string(),
  /** Server-side grounding (ADR-035): recipe ingredient → the user's inventory item. */
  inventoryMatches: z.array(z.object({ name: z.string(), itemId: z.string(), ingredient: z.string().optional() })),
  needsVerification: z.boolean(),
  verificationNotes: z.array(z.string()),
  source: z.enum(['gemini', 'claude', 'mock']),
});
export type Recipe = z.infer<typeof RecipeSchema>;

export const SaveRecipeSchema = z.object({ recipe: RecipeSchema }).strict();
