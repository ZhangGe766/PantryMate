import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { currentUser } from '../auth/requestContext.js';
import type { Category, ExpirySource, ItemStatus, StorageZone } from '../domain/constants.js';
import { ProfileSchema, type Profile, type Recipe } from '../schemas/index.js';
import type { PhotoStore } from '../services/recognition.js';
import type { BarcodeProduct, InventoryItem, Repository, SavedRecipe } from './types.js';

/**
 * Supabase (PostgreSQL) repository (ADR-028).
 *
 * Every user-data query runs with the signed-in user's own access token, using only the
 * public "publishable" key. Postgres therefore sees role=authenticated and auth.uid() =
 * that user, and the RLS policies in supabase/migrations/0002_rls_and_storage.sql decide
 * which rows are visible. The `.eq('user_id', …)` filters below are a second, redundant
 * guard; the real protection is RLS.
 *
 * The optional secret key is used for ONE thing only: writing the shared barcode cache,
 * which normal users may read but not write. Without it, the cache is simply not written.
 */
export interface SupabaseConfig {
  url: string;
  publishableKey: string;
  secretKey?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PHOTO_BUCKET = 'ingredient-photos';

type Row = Record<string, unknown>;

export function userClient(cfg: SupabaseConfig, accessToken: string): SupabaseClient {
  return createClient(cfg.url, cfg.publishableKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/* ---------- row <-> domain mapping (pure, unit-tested) ---------- */

export function profileFromRow(r: Row): Profile {
  return ProfileSchema.parse({
    displayName: r.display_name,
    allergies: r.allergies,
    diets: r.diets,
    timezone: r.timezone,
    notifyLeadDays: r.notify_lead_days,
    notifyOnExpiryDay: r.notify_on_expiry_day,
    notifyHour: r.notify_hour,
  });
}

export function profileToRow(userId: string, p: Profile): Row {
  return {
    user_id: userId,
    display_name: p.displayName,
    allergies: p.allergies,
    diets: p.diets,
    timezone: p.timezone,
    notify_lead_days: p.notifyLeadDays,
    notify_on_expiry_day: p.notifyOnExpiryDay,
    notify_hour: p.notifyHour,
    updated_at: new Date().toISOString(),
  };
}

export function itemFromRow(r: Row): InventoryItem {
  const opt = (v: unknown) => (v === null || v === undefined ? undefined : String(v));
  return {
    id: String(r.id),
    userId: String(r.user_id),
    name: String(r.name),
    category: r.category as Category,
    quantity: Number(r.quantity),
    unit: String(r.unit),
    zone: r.zone as StorageZone,
    expiryDate: String(r.expiry_date),
    expirySource: r.expiry_source as ExpirySource,
    status: r.status as ItemStatus,
    brand: opt(r.brand),
    barcode: opt(r.barcode),
    notes: opt(r.notes),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

const ITEM_COLUMNS: Record<keyof InventoryItem, string> = {
  id: 'id',
  userId: 'user_id',
  name: 'name',
  category: 'category',
  quantity: 'quantity',
  unit: 'unit',
  zone: 'zone',
  expiryDate: 'expiry_date',
  expirySource: 'expiry_source',
  status: 'status',
  brand: 'brand',
  barcode: 'barcode',
  notes: 'notes',
  createdAt: 'created_at',
  updatedAt: 'updated_at',
};

/** Converts a (partial) item to a row. `undefined` optional text becomes SQL null. */
export function itemToRow(item: Partial<InventoryItem>): Row {
  const row: Row = {};
  for (const [key, value] of Object.entries(item) as [keyof InventoryItem, unknown][]) {
    if (!(key in ITEM_COLUMNS)) continue;
    row[ITEM_COLUMNS[key]] = value === undefined ? null : value;
  }
  return row;
}

export function savedFromRow(r: Row): SavedRecipe {
  return { id: String(r.id), userId: String(r.user_id), recipe: r.recipe as Recipe, createdAt: String(r.created_at) };
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.data;
}

/* ---------- repository ---------- */

export class SupabaseRepository implements Repository {
  private admin: SupabaseClient | null;

  constructor(private cfg: SupabaseConfig) {
    this.admin = cfg.secretKey
      ? createClient(cfg.url, cfg.secretKey, { auth: { persistSession: false, autoRefreshToken: false } })
      : null;
  }

  /** A client that acts as the user of the current request (RLS applies). */
  private db(): SupabaseClient {
    return userClient(this.cfg, currentUser().accessToken);
  }

  async getProfile(userId: string) {
    const data = check(await this.db().from('profiles').select('*').eq('user_id', userId).maybeSingle());
    return data ? profileFromRow(data) : null;
  }
  async saveProfile(userId: string, profile: Profile) {
    const data = check(await this.db().from('profiles').upsert(profileToRow(userId, profile)).select().single());
    return profileFromRow(data);
  }

  async listItems(userId: string) {
    const data = check(await this.db().from('inventory_items').select('*').eq('user_id', userId));
    return (data ?? []).map(itemFromRow);
  }
  async findItemsByBarcode(userId: string, barcode: string) {
    const data = check(
      await this.db()
        .from('inventory_items')
        .select('*')
        .eq('user_id', userId)
        .eq('barcode', barcode)
        .order('updated_at', { ascending: false })
        .limit(1),
    );
    return (data ?? []).map(itemFromRow);
  }
  async getItem(userId: string, id: string) {
    if (!UUID.test(id)) return null;
    const data = check(await this.db().from('inventory_items').select('*').eq('user_id', userId).eq('id', id).maybeSingle());
    return data ? itemFromRow(data) : null;
  }
  async insertItem(item: InventoryItem) {
    const data = check(await this.db().from('inventory_items').insert(itemToRow(item)).select().single());
    return itemFromRow(data);
  }
  async updateItem(userId: string, id: string, patch: Partial<InventoryItem>) {
    if (!UUID.test(id)) return null;
    const { id: _i, userId: _u, createdAt: _c, ...rest } = patch;
    const data = check(
      await this.db().from('inventory_items').update(itemToRow(rest)).eq('user_id', userId).eq('id', id).select().maybeSingle(),
    );
    return data ? itemFromRow(data) : null;
  }
  async deleteItem(userId: string, id: string) {
    if (!UUID.test(id)) return false;
    const data = check(await this.db().from('inventory_items').delete().eq('user_id', userId).eq('id', id).select('id'));
    return (data ?? []).length > 0;
  }

  async getBarcode(code: string) {
    const data = check(await this.db().from('barcode_cache').select('*').eq('barcode', code).maybeSingle());
    if (!data) return null;
    return {
      barcode: String(data.barcode),
      name: String(data.name),
      brand: data.brand ?? undefined,
      category: data.category as Category,
      source: 'openfoodfacts',
      fetchedAt: String(data.fetched_at),
    } satisfies BarcodeProduct;
  }
  async putBarcode(p: BarcodeProduct) {
    if (!this.admin) return; // normal users cannot write the shared cache (RLS); skip without the secret key
    check(
      await this.admin.from('barcode_cache').upsert({
        barcode: p.barcode,
        name: p.name,
        brand: p.brand ?? null,
        category: p.category,
        source: p.source,
        fetched_at: p.fetchedAt,
      }),
    );
  }

  async listSavedRecipes(userId: string) {
    const data = check(
      await this.db().from('saved_recipes').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    );
    return (data ?? []).map(savedFromRow);
  }
  async insertSavedRecipe(saved: SavedRecipe) {
    const row = { id: saved.id, user_id: saved.userId, recipe: saved.recipe, created_at: saved.createdAt };
    const data = check(await this.db().from('saved_recipes').insert(row).select().single());
    return savedFromRow(data as Row);
  }
  async deleteSavedRecipe(userId: string, id: string) {
    if (!UUID.test(id)) return false;
    const data = check(await this.db().from('saved_recipes').delete().eq('user_id', userId).eq('id', id).select('id'));
    return (data ?? []).length > 0;
  }
}

/** Stores the compressed photo at ingredient-photos/<userId>/<uuid>.jpg as the signed-in user. */
export function supabasePhotoStore(cfg: SupabaseConfig): PhotoStore {
  return {
    async put(userId, jpeg) {
      const path = `${userId}/${crypto.randomUUID()}.jpg`;
      const { error } = await userClient(cfg, currentUser().accessToken)
        .storage.from(PHOTO_BUCKET)
        .upload(path, jpeg, { contentType: 'image/jpeg', upsert: false });
      if (error) {
        // A failed photo upload must not block ingredient recognition; log it and continue.
        console.warn(`Supabase Storage upload failed: ${error.message}`);
        return null;
      }
      return path;
    },
    async remove(path) {
      const { error } = await userClient(cfg, currentUser().accessToken).storage.from(PHOTO_BUCKET).remove([path]);
      if (error) console.warn(`Supabase Storage remove failed: ${error.message}`);
    },
  };
}
