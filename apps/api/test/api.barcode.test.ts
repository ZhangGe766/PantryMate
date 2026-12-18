import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { AUTH, AUTH_B, item, makeApp } from './helpers.js';

// All Open Food Facts responses here are TEST DOUBLES (recorded-shape fakes), not live calls.
const offHit = {
  status: 1,
  product: { product_name: 'Nutella', brands: 'Ferrero, Nutella', categories_tags: ['en:spreads', 'en:sweet-spreads'] },
};

describe('barcode lookup (F2, ADR-010)', () => {
  it('queries OFF once, then serves from cache', async () => {
    let calls = 0;
    let ua = '';
    const { app } = makeApp({
      fetchFn: async (_url, init) => {
        calls += 1;
        ua = new Headers(init?.headers).get('user-agent') ?? '';
        return new Response(JSON.stringify(offHit), { status: 200 });
      },
    });
    const first = await request(app).get('/api/v1/barcodes/3017624010701').set(AUTH);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ found: true, cached: false, product: { name: 'Nutella', brand: 'Ferrero', category: 'condiments_sauces' } });
    const second = await request(app).get('/api/v1/barcodes/3017624010701').set(AUTH);
    expect(second.body).toMatchObject({ cached: true, source: 'cache' });
    expect(first.body.source).toBe('openfoodfacts');
    expect(calls).toBe(1);
    expect(ua).toMatch(/PantryMate/);
  });

  it('not found keeps the barcode for manual entry', async () => {
    const { app } = makeApp({ fetchFn: async () => new Response(JSON.stringify({ status: 0 }), { status: 404 }) });
    const r = await request(app).get('/api/v1/barcodes/036000291452').set(AUTH);
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ found: false, barcode: '036000291452' });
  });

  it('product without a name counts as not found', async () => {
    const { app } = makeApp({ fetchFn: async () => new Response(JSON.stringify({ status: 1, product: { brands: 'X' } }), { status: 200 }) });
    expect((await request(app).get('/api/v1/barcodes/96385074').set(AUTH)).body.found).toBe(false);
  });

  it('upstream failure → 502 with barcode retained', async () => {
    const { app } = makeApp({
      fetchFn: async () => {
        throw new TypeError('network down');
      },
    });
    const r = await request(app).get('/api/v1/barcodes/3017624010701').set(AUTH);
    expect(r.status).toBe(502);
    expect(r.body.error).toMatchObject({ code: 'LOOKUP_UNAVAILABLE', details: { barcode: '3017624010701' } });
    const { app: app2 } = makeApp({ fetchFn: async () => new Response('oops', { status: 503 }) });
    expect((await request(app2).get('/api/v1/barcodes/3017624010701').set(AUTH)).status).toBe(502);
  });

  it('rejects invalid barcodes (400)', async () => {
    const { app } = makeApp();
    expect((await request(app).get('/api/v1/barcodes/3017624010702').set(AUTH)).status).toBe(400);
    expect((await request(app).get('/api/v1/barcodes/abc').set(AUTH)).status).toBe(400);
  });

  it("finds the user's own earlier item first, without calling OFF (ADR-029)", async () => {
    let calls = 0;
    const { app } = makeApp({
      fetchFn: async () => {
        calls += 1;
        return new Response(JSON.stringify({ status: 0 }), { status: 404 });
      },
    });
    // Unknown to OFF → user enters it manually with the barcode kept …
    expect((await request(app).get('/api/v1/barcodes/036000291452').set(AUTH)).status).toBe(404);
    await request(app)
      .post('/api/v1/items')
      .set(AUTH)
      .send(item({ name: 'Local tofu', category: 'other', zone: 'fridge', unit: 'box', barcode: '036000291452' }))
      .expect(201);
    // … and the next scan finds it in their own history, even after it was consumed.
    const created = await request(app).get('/api/v1/items?status=all').set(AUTH);
    await request(app).patch(`/api/v1/items/${created.body.items[0].id}`).set(AUTH).send({ status: 'consumed' }).expect(200);
    const again = await request(app).get('/api/v1/barcodes/036000291452').set(AUTH);
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({
      found: true,
      source: 'my_items',
      product: { name: 'Local tofu', category: 'other', zone: 'fridge', unit: 'box', source: 'my_items' },
    });
    expect(calls).toBe(1);
    // Another user does not see it (per-user history).
    expect((await request(app).get('/api/v1/barcodes/036000291452').set(AUTH_B)).status).toBe(404);
  });
});
