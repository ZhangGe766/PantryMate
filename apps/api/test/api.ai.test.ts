import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { MockProvider } from '../src/ai/mockProvider.js';
import { AUTH, FakeProvider, item, jpeg, makeApp } from './helpers.js';

// AI responses below are TEST DOUBLES that exercise parsing/fallback logic. They are not
// real Gemini outputs and are not evaluation evidence.

const recipeJson = (over: Record<string, unknown> = {}) => ({
  title: 'Tomato spinach omelette',
  rationale: 'Uses your expiring tomatoes',
  estimatedMinutes: 15,
  servings: 1,
  ingredients: [
    { name: 'tomato', quantity: '1', fromInventory: true },
    { name: 'spinach', quantity: '1 cup', fromInventory: true },
  ],
  usesInventory: ['Tomatoes', 'spinach'],
  usesExpiring: ['Tomatoes'],
  missingIngredients: [],
  substitutions: [],
  steps: ['Chop', 'Cook'],
  ...over,
});

describe('AI recognition (F5)', () => {
  it('compresses the photo and returns candidates that require confirmation', async () => {
    const ai = new FakeProvider([JSON.stringify({ items: [{ name: 'Tomato', category: 'vegetables', confidence: 0.9 }, { name: 'tomato', category: 'vegetables', confidence: 0.95 }] })]);
    const { app, logs } = makeApp({ ai });
    const res = await request(app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), { filename: 'p.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([{ name: 'tomato', category: 'vegetables', confidence: 0.95 }]);
    expect(res.body.requiresConfirmation).toBe(true);
    expect(res.body.imageBytes).toBeLessThan(1024 * 1024);
    expect(ai.prompts[0]).toMatch(/Do NOT judge freshness/);
    expect(logs[0]).toMatchObject({ kind: 'recognition', usable: true, strictSchemaValid: true, attempts: 1 });
  });

  it('repairs unknown categories leniently and records strict-invalid output', async () => {
    const ai = new FakeProvider([JSON.stringify({ items: [{ name: 'kimchi', category: 'Fermented Food' }] })]);
    const { app, logs } = makeApp({ ai });
    const res = await request(app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), 'p.jpg');
    expect(res.body.items[0]).toMatchObject({ name: 'kimchi', category: 'other' });
    expect(res.body.strictValid).toBe(false);
    expect(logs[0]?.strictSchemaValid).toBe(false);
  });

  it('retries once on malformed JSON, then succeeds', async () => {
    const ai = new FakeProvider(['not json at all', '```json\n{"items":[{"name":"egg","category":"eggs"}]}\n```']);
    const { app, logs } = makeApp({ ai });
    const res = await request(app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), 'p.jpg');
    expect(res.status).toBe(200);
    expect(logs[0]?.attempts).toBe(2);
  });

  it('empty result is a valid answer (UI offers manual entry)', async () => {
    const { app } = makeApp({ ai: new FakeProvider(['{"items":[]}']) });
    const res = await request(app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), 'p.jpg');
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
  });

  it('degrades gracefully: invalid twice → 502, provider error → 502, timeout → 504', async () => {
    const bad = makeApp({ ai: new FakeProvider(['{"items":"nope"}']) });
    const r1 = await request(bad.app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), 'p.jpg');
    expect(r1.status).toBe(502);
    expect(r1.body.error.code).toBe('AI_UNAVAILABLE');
    expect(bad.logs[0]).toMatchObject({ usable: false, error: 'schema_invalid', attempts: 2 });

    const err = makeApp({ ai: new FakeProvider([new Error('quota')]) });
    expect((await request(err.app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), 'p.jpg')).status).toBe(502);

    const slow = makeApp({ ai: new FakeProvider(['hang']), aiTimeoutMs: 1000 });
    const r3 = await request(slow.app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), 'p.jpg');
    expect(r3.status).toBe(504);
    expect(slow.logs[0]).toMatchObject({ usable: false, error: 'timeout' });
  });

  it('never passes freshness or expiry judgements through, and writes nothing to inventory (FR-F5-05, FR-F5-08)', async () => {
    const out = { items: [{ name: 'milk', category: 'dairy', confidence: 0.9, expiryDate: '2026-12-20', fresh: true, safeToEat: 'yes' }] };
    const { app } = makeApp({ ai: new FakeProvider([JSON.stringify(out)]) });
    const res = await request(app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), 'p.jpg');
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([{ name: 'milk', category: 'dairy', confidence: 0.9 }]);
    expect(JSON.stringify(res.body)).not.toMatch(/expiryDate|fresh|safe/i);
    const inv = await request(app).get('/api/v1/items?status=all').set(AUTH);
    expect(inv.body.items).toEqual([]);
  });

  it('stores the photo and returns its path; a failed recognition deletes it (no orphans)', async () => {
    const stored: string[] = [];
    const removed: string[] = [];
    const photos = {
      put: async (userId: string) => {
        const p = `${userId}/${stored.length + 1}.jpg`;
        stored.push(p);
        return p;
      },
      remove: async (p: string) => void removed.push(p),
    };
    const ok = makeApp({ ai: new FakeProvider(['{"items":[{"name":"egg","category":"eggs"}]}']), photos });
    const r1 = await request(ok.app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), 'p.jpg');
    expect(r1.body.photoPath).toBe(stored[0]);
    expect(removed).toEqual([]);

    const bad = makeApp({ ai: new FakeProvider([new Error('503 high demand')]), photos });
    const r2 = await request(bad.app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), 'p.jpg');
    expect(r2.status).toBe(503);
    expect(r2.body.error.code).toBe('AI_BUSY');
    expect(removed).toEqual([stored[1]]);
  });

  it('a Storage failure does not block recognition', async () => {
    const photos = { put: async () => Promise.reject(new Error('storage down')) };
    const { app } = makeApp({ ai: new FakeProvider(['{"items":[{"name":"egg","category":"eggs"}]}']), photos });
    const r = await request(app).post('/api/v1/recognitions').set(AUTH).attach('photo', await jpeg(), 'p.jpg');
    expect(r.status).toBe(200);
    expect(r.body.photoPath).toBeNull();
  });

  it('rejects missing, non-image and corrupt uploads', async () => {
    const { app } = makeApp();
    expect((await request(app).post('/api/v1/recognitions').set(AUTH)).status).toBe(400);
    expect((await request(app).post('/api/v1/recognitions').set(AUTH).attach('photo', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' })).status).toBe(415);
    expect((await request(app).post('/api/v1/recognitions').set(AUTH).attach('photo', Buffer.from('notreallyajpeg'), { filename: 'a.jpg', contentType: 'image/jpeg' })).status).toBe(400);
  });

  it('rate limits AI endpoints (429)', async () => {
    const { app } = makeApp({ rate: 1 });
    await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ confirmedIngredients: [{ name: 'egg' }] });
    const r = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ confirmedIngredients: [{ name: 'egg' }] });
    expect(r.status).toBe(429);
  });
});

describe('AI recipes (F6)', () => {
  async function seeded(ai: FakeProvider, profile: object = {}) {
    const ctx = makeApp({ ai });
    const add = async (o: Record<string, unknown>) => (await request(ctx.app).post('/api/v1/items').set(AUTH).send(item(o))).body.id as string;
    const tomato = await add({ name: 'Tomatoes', category: 'vegetables', expiryDate: '2026-12-19' });
    const spinach = await add({ name: 'Spinach', category: 'vegetables', expiryDate: '2026-12-28' });
    const old = await add({ name: 'Old cream', category: 'dairy', expiryDate: '2026-12-01' });
    await request(ctx.app).put('/api/v1/profile').set(AUTH).send(profile);
    return { ...ctx, ids: { tomato, spinach, old } };
  }

  it('puts expiring items first in the prompt, excludes expired items, grounds to inventory', async () => {
    const ai = new FakeProvider([JSON.stringify({ recipes: [recipeJson()] })]);
    const { app, ids } = await seeded(ai);
    const res = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [ids.spinach, ids.tomato, ids.old] });
    expect(res.status).toBe(200);
    expect(ai.prompts[0]).toMatch(/- Tomatoes \(EXPIRING in 1 day\(s\)\)\n- Spinach \(10 days left\)/);
    expect(ai.prompts[0]).not.toMatch(/Old cream/);
    expect(res.body.excludedExpired).toEqual(['Old cream']);
    const r = res.body.recipes[0];
    expect(r.inventoryMatches.map((m: { itemId: string }) => m.itemId).sort()).toEqual([ids.tomato, ids.spinach].sort());
    expect(r.needsVerification).toBe(false);
    expect(res.body.disclaimer).toMatch(/inspect food/);
  });

  it('removes recipes that violate allergies/diet and flags uncertain ones', async () => {
    const ai = new FakeProvider([
      JSON.stringify({
        recipes: [
          recipeJson({ title: 'Peanut noodles', ingredients: [{ name: 'peanut sauce', quantity: '2 tbsp', fromInventory: false }] }),
          recipeJson({ title: 'Bacon salad', substitutions: [{ ingredient: 'tofu', substitute: 'bacon bits' }] }),
          recipeJson({ title: 'Chicken salad', missingIngredients: ['chicken breast'] }),
          recipeJson({ title: 'Plain tomato salad' }),
        ],
      }),
    ]);
    const { app, ids } = await seeded(ai, { allergies: ['peanuts'], diets: ['halal'] });
    const res = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [ids.tomato] });
    expect(ai.prompts[0]).toMatch(/peanuts/);
    expect(ai.prompts[0]).toMatch(/halal/);
    const titles = res.body.recipes.map((r: { title: string }) => r.title);
    // Ranked: same expiring use, fewer things to buy first.
    expect(titles).toEqual(['Plain tomato salad', 'Chicken salad']);
    expect(res.body.rejectedCount).toBe(2);
    expect(res.body.regenerated).toBe(false);
    expect(res.body.recipes[1]).toMatchObject({ needsVerification: true });
    expect(res.body.recipes[1].verificationNotes[0]).toMatch(/chicken breast/);
  });

  it('accepts confirmed photo ingredients without inventory', async () => {
    const ai = new MockProvider();
    const { app } = makeApp({ ai });
    const res = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ confirmedIngredients: [{ name: 'egg', category: 'eggs' }] });
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('mock');
    expect(res.body.recipes[0].inventoryMatches).toEqual([]);
  });

  it('validates requests and handles all-expired selections', async () => {
    const { app, ids } = await seeded(new FakeProvider(['{"recipes":[]}']));
    expect((await request(app).post('/api/v1/recipes/generate').set(AUTH).send({})).status).toBe(400);
    expect((await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: ['nope'] })).body.error.code).toBe('UNKNOWN_ITEM');
    expect((await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [ids.old] })).body.error.code).toBe('NO_USABLE_INGREDIENTS');
    const empty = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [ids.tomato] });
    expect(empty.body.recipes).toEqual([]);
  });

  it('grounds ingredients on the server: model claims do not decide inventory use or expiring use', async () => {
    const ai = new FakeProvider([
      JSON.stringify({
        recipes: [
          recipeJson({
            ingredients: [
              { name: 'spinach', quantity: '1 cup', fromInventory: false },
              { name: 'eggplant', quantity: '1', fromInventory: true },
              { name: 'salt', quantity: 'pinch', fromInventory: false },
            ],
            usesInventory: ['eggplant'],
            usesExpiring: ['eggplant'],
            missingIngredients: [],
          }),
        ],
      }),
    ]);
    const { app, ids } = await seeded(ai);
    const res = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [ids.tomato, ids.spinach] });
    const r = res.body.recipes[0];
    expect(r.ingredients.map((i: { fromInventory: boolean }) => i.fromInventory)).toEqual([true, false, false]);
    expect(r.usesInventory).toEqual(['Spinach']);
    expect(r.usesExpiring).toEqual([]); // Spinach is not expiring; the model's claim is ignored
    expect(r.missingIngredients).toEqual(['eggplant']); // claimed from inventory but not owned; salt is a staple
    expect(r.inventoryMatches).toEqual([{ name: 'Spinach', itemId: ids.spinach, ingredient: 'spinach' }]);
  });

  it('rejects a recipe whose steps or title break a constraint', async () => {
    const ai = new FakeProvider([
      JSON.stringify({
        recipes: [
          recipeJson({ title: 'Tomato bake', steps: ['Chop tomatoes', 'Top with grated cheese and bake'] }),
          recipeJson({ title: 'Cheesy tomato toast' }),
          recipeJson({ title: 'Tomato soup' }),
        ],
      }),
    ]);
    const { app, ids } = await seeded(ai, { allergies: ['dairy'] });
    const res = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [ids.tomato] });
    expect(res.body.recipes.map((r: { title: string }) => r.title)).toEqual(['Tomato soup']);
    expect(res.body.rejected[0].reasons[0]).toMatch(/dairy allergy/);
  });

  it('does not reject on cooking verbs or on step words that refer to a checked ingredient (real run 1 false positives)', async () => {
    // Shapes taken from the 2026-12-18 real benchmark run (s21, s17), where these were wrongly removed.
    const ai = new FakeProvider([
      JSON.stringify({
        recipes: [
          recipeJson({ title: 'Garlic tomato quinoa', ingredients: [{ name: 'tomato', quantity: '2', fromInventory: true }, { name: 'garlic', quantity: '2 cloves', fromInventory: false }], steps: ['Chop the tomatoes and mince the garlic.', 'Cook'] }),
          recipeJson({ title: 'Rice noodle stir-fry', ingredients: [{ name: 'rice noodles', quantity: '200 g', fromInventory: false }], steps: ['Add the noodles and toss.'] }),
          recipeJson({ title: 'Noodle toss', ingredients: [{ name: 'rice noodles', quantity: '200 g', fromInventory: false }], steps: ['Add the noodles, then stir in some bread crumbs.'] }),
        ],
      }),
    ]);
    const { app, ids } = await seeded(ai, { allergies: ['gluten'], diets: ['vegetarian'] });
    const res = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [ids.tomato] });
    expect(res.body.recipes.map((r: { title: string }) => r.title).sort()).toEqual(['Garlic tomato quinoa', 'Rice noodle stir-fry']);
    expect(res.body.rejected).toEqual([{ title: 'Noodle toss', reasons: [expect.stringMatching(/bread.*gluten restriction/)] }]);
  });

  it('asks the model once more when every suggestion broke a constraint (FR-F6-05)', async () => {
    const ai = new FakeProvider([
      JSON.stringify({ recipes: [recipeJson({ title: 'Bacon tomato pasta', missingIngredients: ['bacon'] })] }),
      JSON.stringify({ recipes: [recipeJson({ title: 'Tomato salad' })] }),
    ]);
    const { app, ids, logs } = await seeded(ai, { diets: ['halal'] });
    const res = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [ids.tomato] });
    expect(res.body.regenerated).toBe(true);
    expect(res.body.recipes.map((r: { title: string }) => r.title)).toEqual(['Tomato salad']);
    expect(res.body.rejectedCount).toBe(1);
    expect(ai.prompts[1]).toMatch(/previous suggestions were removed.*bacon \(halal diet\)/);
    expect(logs.filter((l) => l.kind === 'recipes')).toHaveLength(2);
  });

  it('returns an empty result, not an error, when the retry also breaks the rules or fails', async () => {
    const bad = JSON.stringify({ recipes: [recipeJson({ title: 'Ham toast', missingIngredients: ['ham'] })] });
    const { app, ids } = await seeded(new FakeProvider([bad, bad]), { diets: ['halal'] });
    const res = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [ids.tomato] });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ recipes: [], regenerated: true, rejectedCount: 2 });
    const failing = await seeded(new FakeProvider([bad, new Error('503')]), { diets: ['halal'] });
    const res2 = await request(failing.app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [failing.ids.tomato] });
    expect(res2.status).toBe(200);
    expect(res2.body).toMatchObject({ recipes: [], regenerated: true, rejectedCount: 1 });
  });

  it('photo entry also uses the expiring inventory; items that conflict with the profile are not sent', async () => {
    const ai = new FakeProvider([JSON.stringify({ recipes: [recipeJson()] })]);
    const { app } = await seeded(ai, { diets: ['vegetarian'] });
    const res = await request(app)
      .post('/api/v1/recipes/generate')
      .set(AUTH)
      .send({ confirmedIngredients: [{ name: 'egg' }, { name: 'bacon' }], includeExpiringInventory: true });
    expect(res.status).toBe(200);
    expect(res.body.addedExpiring).toEqual(['Tomatoes']);
    expect(res.body.excludedConflicts).toEqual(['bacon']);
    expect(ai.prompts[0]).toMatch(/- Tomatoes \(EXPIRING in 1 day\(s\)\)\n- egg \(on hand\)/);
    expect(ai.prompts[0]).not.toMatch(/bacon \(/);
    expect(res.body.recipes[0].usesExpiring).toEqual(['Tomatoes']);
    const only = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ confirmedIngredients: [{ name: 'bacon' }] });
    expect(only.status).toBe(400);
    expect(only.body.error.message).toMatch(/conflict with your allergies or diet/);
  });

  it('saves, lists and removes favourites', async () => {
    const ai = new FakeProvider([JSON.stringify({ recipes: [recipeJson()] })]);
    const { app, ids } = await seeded(ai);
    const gen = await request(app).post('/api/v1/recipes/generate').set(AUTH).send({ itemIds: [ids.tomato] });
    const recipe = gen.body.recipes[0];
    const saved = await request(app).post('/api/v1/recipes/saved').set(AUTH).send({ recipe });
    expect(saved.status).toBe(201);
    const again = await request(app).post('/api/v1/recipes/saved').set(AUTH).send({ recipe });
    expect(again.status).toBe(200); // idempotent
    const list = await request(app).get('/api/v1/recipes/saved').set(AUTH);
    expect(list.body.items).toHaveLength(1);
    expect((await request(app).post('/api/v1/recipes/saved').set(AUTH).send({ recipe: { title: 'x' } })).status).toBe(400);
    expect((await request(app).delete(`/api/v1/recipes/saved/${saved.body.id}`).set(AUTH)).status).toBe(204);
    expect((await request(app).delete(`/api/v1/recipes/saved/${saved.body.id}`).set(AUTH)).status).toBe(404);
  });
});
