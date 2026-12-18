import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { userIdOf } from '../auth/index.js';
import { getShelfLifeReference, SHELF_LIFE_SOURCE } from '../domain/shelfLife.js';
import { addDays } from '../domain/urgency.js';
import { AppError, notFound } from '../lib/errors.js';
import { newId } from '../lib/ids.js';
import type { Repository } from '../repo/types.js';
import {
  ItemCreateSchema,
  ItemListQuerySchema,
  ItemUpdateSchema,
  ProfileUpdateSchema,
  RecipeRequestSchema,
  ReferenceQuerySchema,
  SaveRecipeSchema,
} from '../schemas/index.js';
import type { BarcodeService } from '../services/barcode.js';
import type { InventoryService, ProfileService } from '../services/inventory.js';
import type { RecognitionService } from '../services/recognition.js';
import type { RecipeService } from '../services/recipes.js';

export interface Services {
  repo: Repository;
  profiles: ProfileService;
  inventory: InventoryService;
  barcodes: BarcodeService;
  recognition: RecognitionService;
  recipes: RecipeService;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpeg|png|webp|heic|heif)$/.test(file.mimetype)) cb(null, true);
    else cb(new AppError(415, 'UNSUPPORTED_MEDIA', 'Upload a JPEG, PNG, WebP or HEIC image'));
  },
});

export function apiRouter(s: Services, opts: { aiRateLimitPerMinute: number }): Router {
  const r = Router();
  const aiLimiter: RequestHandler = rateLimit({
    windowMs: 60_000,
    limit: opts.aiRateLimitPerMinute,
    keyGenerator: (req) => req.userId ?? 'anon',
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many AI requests. Please wait a minute.' } });
    },
  });

  /* F1 profile */
  r.get('/profile', async (req, res) => {
    res.json(await s.profiles.get(userIdOf(req)));
  });
  r.put('/profile', async (req, res) => {
    const patch = ProfileUpdateSchema.parse(req.body);
    res.json(await s.profiles.update(userIdOf(req), patch));
  });

  /* F2/F3 inventory */
  r.get('/items', async (req, res) => {
    const q = ItemListQuerySchema.parse(req.query);
    res.json(await s.inventory.list(userIdOf(req), q));
  });
  r.post('/items', async (req, res) => {
    const body = ItemCreateSchema.parse(req.body);
    res.status(201).json(await s.inventory.create(userIdOf(req), body));
  });
  r.get('/items/:id', async (req, res) => {
    res.json(await s.inventory.get(userIdOf(req), req.params.id!));
  });
  r.patch('/items/:id', async (req, res) => {
    const body = ItemUpdateSchema.parse(req.body);
    res.json(await s.inventory.update(userIdOf(req), req.params.id!, body));
  });
  r.delete('/items/:id', async (req, res) => {
    await s.inventory.remove(userIdOf(req), req.params.id!);
    res.status(204).end();
  });

  /* F2 barcode */
  r.get('/barcodes/:code', async (req, res) => {
    const result = await s.barcodes.lookup(req.params.code!, userIdOf(req));
    res.status(result.found ? 200 : 404).json(result);
  });

  /* F3 storage reference: USDA FoodKeeper product match, else category estimate (ADR-030) */
  r.get('/references/shelf-life', async (req, res) => {
    const q = ReferenceQuerySchema.parse(req.query);
    const ref = getShelfLifeReference(q.category, q.zone, q.name || undefined);
    const from = q.from ?? (await s.inventory.todayFor(userIdOf(req))).today;
    res.json({
      ...ref,
      from,
      suggestedExpiryDate: ref.days == null ? null : addDays(from, ref.days),
      source: ref.basis === 'product' ? SHELF_LIFE_SOURCE.product : SHELF_LIFE_SOURCE.category,
    });
  });

  /* F5 recognition */
  r.post('/recognitions', aiLimiter, upload.single('photo'), async (req, res) => {
    if (!req.file) throw new AppError(400, 'PHOTO_REQUIRED', 'Attach a photo in the "photo" field');
    res.json(await s.recognition.recognize(userIdOf(req), req.file.buffer));
  });

  /* F6 recipes */
  r.post('/recipes/generate', aiLimiter, async (req, res) => {
    const body = RecipeRequestSchema.parse(req.body);
    res.json(await s.recipes.generate(userIdOf(req), body));
  });
  r.get('/recipes/saved', async (req, res) => {
    const list = await s.repo.listSavedRecipes(userIdOf(req));
    res.json({ items: list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
  });
  r.post('/recipes/saved', async (req, res) => {
    const { recipe } = SaveRecipeSchema.parse(req.body);
    const userId = userIdOf(req);
    const existing = (await s.repo.listSavedRecipes(userId)).find((x) => x.recipe.id === recipe.id);
    if (existing) {
      res.status(200).json(existing);
      return;
    }
    const saved = await s.repo.insertSavedRecipe({ id: newId(), userId, recipe, createdAt: new Date().toISOString() });
    res.status(201).json(saved);
  });
  r.delete('/recipes/saved/:id', async (req, res) => {
    if (!(await s.repo.deleteSavedRecipe(userIdOf(req), req.params.id!))) throw notFound('Saved recipe');
    res.status(204).end();
  });

  return r;
}
