import cors from 'cors';
import express from 'express';
import type { AiProvider } from './ai/provider.js';
import { requireAuth, type AuthVerifier } from './auth/index.js';
import { fileAiLogger, type AiLogger } from './lib/aiLog.js';
import { AppError, errorHandler } from './lib/errors.js';
import type { Repository } from './repo/types.js';
import { apiRouter } from './routes/index.js';
import { BarcodeService, type FetchLike } from './services/barcode.js';
import { InventoryService, ProfileService } from './services/inventory.js';
import { noPhotoStore, RecognitionService, type PhotoStore } from './services/recognition.js';
import { RecipeService } from './services/recipes.js';

export interface AppDeps {
  repo: Repository;
  verifier: AuthVerifier;
  ai: AiProvider;
  fetchFn?: FetchLike;
  aiLog?: AiLogger;
  photos?: PhotoStore;
  now?: () => Date;
  aiTimeoutMs?: number;
  aiRateLimitPerMinute?: number;
  off?: { baseUrl: string; userAgent: string };
  corsOrigin?: string;
}

export function createApp(d: AppDeps) {
  const profiles = new ProfileService(d.repo);
  const inventory = new InventoryService(d.repo, profiles, d.now);
  const aiLog = d.aiLog ?? fileAiLogger(undefined);
  const timeout = d.aiTimeoutMs ?? 15_000;
  const services = {
    repo: d.repo,
    profiles,
    inventory,
    barcodes: new BarcodeService(d.repo, d.fetchFn ?? fetch, {
      baseUrl: d.off?.baseUrl ?? 'https://world.openfoodfacts.org',
      userAgent: d.off?.userAgent ?? 'PantryMate/0.1 (university senior project)',
      timeoutMs: 8000,
    }),
    recognition: new RecognitionService(d.ai, aiLog, timeout, d.photos ?? noPhotoStore),
    recipes: new RecipeService(d.ai, aiLog, timeout, inventory, profiles),
  };

  const app = express();
  app.disable('x-powered-by');
  app.use(cors(d.corsOrigin ? { origin: d.corsOrigin } : undefined));
  app.use(express.json({ limit: '200kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', ai: d.ai.name, auth: d.verifier.name, time: new Date().toISOString() });
  });

  app.use('/api/v1', requireAuth(d.verifier), apiRouter(services, { aiRateLimitPerMinute: d.aiRateLimitPerMinute ?? 10 }));
  app.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'Route not found')));
  app.use(errorHandler);
  return app;
}
