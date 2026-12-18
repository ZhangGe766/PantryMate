import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { AUTH, AUTH_B, item, makeApp } from './helpers.js';

describe('auth boundary', () => {
  const { app } = makeApp();
  it('health is public', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
  it.each([[undefined], ['Bearer'], ['Bearer nope'], ['Basic dev.user_a']])('401 for header %s', async (h) => {
    const req = request(app).get('/api/v1/items');
    const res = h ? await req.set('Authorization', h) : await req;
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
  it('404 for unknown route', async () => {
    expect((await request(app).get('/api/v1/nope').set(AUTH)).status).toBe(404);
  });
});

describe('profile (F1)', () => {
  it('returns defaults, then saves valid updates and rejects invalid ones', async () => {
    const { app } = makeApp();
    const def = await request(app).get('/api/v1/profile').set(AUTH);
    expect(def.body).toMatchObject({ allergies: [], diets: [], notifyLeadDays: 3, timezone: 'Asia/Bangkok' });

    const ok = await request(app).put('/api/v1/profile').set(AUTH).send({ allergies: ['peanuts'], diets: ['halal'], notifyLeadDays: 2 });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ allergies: ['peanuts'], diets: ['halal'], notifyLeadDays: 2 });

    for (const bad of [{ allergies: ['chocolate'] }, { notifyLeadDays: 30 }, { timezone: 'Nowhere/Land' }, { unknown: 1 }]) {
      const r = await request(app).put('/api/v1/profile').set(AUTH).send(bad);
      expect(r.status).toBe(400);
      expect(r.body.error.code).toBe('VALIDATION_ERROR');
    }
    // concurrent updates must not lose each other's fields
    await Promise.all([
      request(app).put('/api/v1/profile').set(AUTH).send({ timezone: 'UTC' }),
      request(app).put('/api/v1/profile').set(AUTH).send({ allergies: ['sesame'] }),
      request(app).put('/api/v1/profile').set(AUTH).send({ diets: ['vegan'] }),
    ]);
    expect((await request(app).get('/api/v1/profile').set(AUTH)).body).toMatchObject({ timezone: 'UTC', allergies: ['sesame'], diets: ['vegan'] });

    const bodyErr = await request(app).put('/api/v1/profile').set(AUTH).set('Content-Type', 'application/json').send('{bad');
    expect(bodyErr.status).toBe(400);
  });
});

describe('inventory CRUD + dashboard (F2, F3)', () => {
  it('creates, lists with urgency, edits, consumes, deletes', async () => {
    const { app } = makeApp(); // now = 2026-12-18 12:00 Bangkok
    const mk = (o: Record<string, unknown>) => request(app).post('/api/v1/items').set(AUTH).send(item(o));
    const milk = await mk({ name: 'Milk', expiryDate: '2026-12-20' });
    expect(milk.status).toBe(201);
    expect(milk.body).toMatchObject({ urgency: 'expiring_soon', daysLeft: 2, status: 'active', expirySource: 'manual' });
    await mk({ name: 'Yogurt', expiryDate: '2026-12-17' });
    await mk({ name: 'Rice', category: 'grains_pasta', zone: 'pantry', expiryDate: '2027-06-01' });
    await mk({ name: 'Bread', category: 'bakery', zone: 'pantry', expiryDate: '2026-12-18' });

    const list = await request(app).get('/api/v1/items').set(AUTH);
    expect(list.body.today).toBe('2026-12-18');
    expect(list.body.items.map((i: { name: string }) => i.name)).toEqual(['Yogurt', 'Bread', 'Milk', 'Rice']);
    expect(list.body.counts).toEqual({ expired: 1, expiring_soon: 2, fresh: 1, no_date: 0 });

    const pantry = await request(app).get('/api/v1/items?zone=pantry').set(AUTH);
    expect(pantry.body.items).toHaveLength(2);

    const id = milk.body.id;
    const edited = await request(app).patch(`/api/v1/items/${id}`).set(AUTH).send({ expiryDate: '2026-12-30', quantity: 0.5 });
    expect(edited.body).toMatchObject({ urgency: 'fresh', quantity: 0.5 });

    const consumed = await request(app).patch(`/api/v1/items/${id}`).set(AUTH).send({ status: 'consumed' });
    expect(consumed.body.status).toBe('consumed');
    const active = await request(app).get('/api/v1/items').set(AUTH);
    expect(active.body.items.find((i: { id: string }) => i.id === id)).toBeUndefined();
    const history = await request(app).get('/api/v1/items?status=consumed').set(AUTH);
    expect(history.body.items).toHaveLength(1);
    expect(history.body.counts.fresh).toBe(0); // history does not count as active stock

    const closed = await request(app).patch(`/api/v1/items/${id}`).set(AUTH).send({ quantity: 2 });
    expect(closed.status).toBe(409);

    expect((await request(app).get(`/api/v1/items/${id}`).set(AUTH)).status).toBe(200);
    expect((await request(app).delete(`/api/v1/items/${id}`).set(AUTH)).status).toBe(204);
    expect((await request(app).delete(`/api/v1/items/${id}`).set(AUTH)).status).toBe(404);
    expect((await request(app).get(`/api/v1/items/${id}`).set(AUTH)).status).toBe(404);
    expect((await request(app).patch(`/api/v1/items/${id}`).set(AUTH).send({ quantity: 1 })).status).toBe(404);
  });

  it('respects the user time zone for "today"', async () => {
    // 18:30 UTC = 01:30 next day in Bangkok, 13:30 same day in New York
    const { app } = makeApp({ now: new Date('2026-12-18T18:30:00Z') });
    await request(app).post('/api/v1/items').set(AUTH).send(item({ expiryDate: '2026-12-18' }));
    const bkk = await request(app).get('/api/v1/items').set(AUTH);
    expect(bkk.body.items[0]).toMatchObject({ urgency: 'expired', daysLeft: -1 });
    await request(app).put('/api/v1/profile').set(AUTH).send({ timezone: 'America/New_York' });
    const ny = await request(app).get('/api/v1/items').set(AUTH);
    expect(ny.body.items[0]).toMatchObject({ urgency: 'expiring_soon', daysLeft: 0 });
  });

  it('validates input (400)', async () => {
    const { app } = makeApp();
    for (const bad of [
      item({ name: '' }),
      item({ zone: 'garage' }),
      item({ quantity: -1 }),
      item({ expiryDate: '2026-02-30' }),
      item({ expiryDate: undefined }),
      item({ barcode: '12ab' }),
      { ...item(), userId: 'x' },
    ]) {
      const r = await request(app).post('/api/v1/items').set(AUTH).send(bad);
      expect(r.status, JSON.stringify(bad)).toBe(400);
    }
    expect((await request(app).get('/api/v1/items?status=weird').set(AUTH)).status).toBe(400);
    const created = await request(app).post('/api/v1/items').set(AUTH).send(item());
    expect((await request(app).patch(`/api/v1/items/${created.body.id}`).set(AUTH).send({})).status).toBe(400);
  });

  it('isolates users from each other', async () => {
    const { app } = makeApp();
    const a = await request(app).post('/api/v1/items').set(AUTH).send(item());
    expect((await request(app).get(`/api/v1/items/${a.body.id}`).set(AUTH_B)).status).toBe(404);
    expect((await request(app).get('/api/v1/items').set(AUTH_B)).body.items).toHaveLength(0);
    expect((await request(app).delete(`/api/v1/items/${a.body.id}`).set(AUTH_B)).status).toBe(404);
  });

  it('suggests an editable reference expiry date', async () => {
    const { app } = makeApp();
    const r = await request(app).get('/api/v1/references/shelf-life?category=dairy&zone=fridge').set(AUTH);
    expect(r.body).toMatchObject({ days: 7, from: '2026-12-18', suggestedExpiryDate: '2026-12-25' });
    const none = await request(app).get('/api/v1/references/shelf-life?category=dairy&zone=pantry&from=2026-12-01').set(AUTH);
    expect(none.body.suggestedExpiryDate).toBeNull();
    expect((await request(app).get('/api/v1/references/shelf-life?category=x&zone=fridge').set(AUTH)).status).toBe(400);
    expect(r.body).toMatchObject({ basis: 'category', source: { verified: false } });
  });

  it('storage reference uses the FoodKeeper product when the item name matches (ADR-030)', async () => {
    const { app } = makeApp();
    const r = await request(app).get('/api/v1/references/shelf-life?category=dairy&zone=fridge&name=Greek%20yogurt').set(AUTH);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      basis: 'product',
      status: 'days',
      days: 7,
      maxDays: 14,
      suggestedExpiryDate: '2026-12-25',
      product: { name: 'Yogurt' },
      source: { name: 'USDA FSIS FoodKeeper', version: 128, verified: true },
    });
    const milk = await request(app).get('/api/v1/references/shelf-life?category=dairy&zone=fridge&name=Milk').set(AUTH);
    expect(milk.body).toMatchObject({ status: 'use_by', days: null, suggestedExpiryDate: null });
    expect((await request(app).get(`/api/v1/references/shelf-life?category=dairy&zone=fridge&name=${'x'.repeat(81)}`).set(AUTH)).status).toBe(400);
  });
});
