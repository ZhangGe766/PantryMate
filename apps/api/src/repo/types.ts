import type { Category, ExpirySource, ItemStatus, StorageZone } from '../domain/constants.js';
import type { Profile, Recipe } from '../schemas/index.js';

export interface InventoryItem {
  id: string;
  userId: string;
  name: string;
  category: Category;
  quantity: number;
  unit: string;
  zone: StorageZone;
  expiryDate: string;
  expirySource: ExpirySource;
  status: ItemStatus;
  brand?: string;
  barcode?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BarcodeProduct {
  barcode: string;
  name: string;
  brand?: string;
  category: Category;
  /** Where the product details came from (ADR-029): the user's own earlier items, the shared cache or a live OFF call. */
  source: 'my_items' | 'openfoodfacts';
  /** Storage zone / unit the user chose last time (only for source "my_items"). */
  zone?: StorageZone;
  unit?: string;
  fetchedAt: string;
}

export interface SavedRecipe {
  id: string;
  userId: string;
  recipe: Recipe;
  createdAt: string;
}

/**
 * Data-access boundary. The dev build uses MemoryRepository (optionally persisted to a
 * JSON file); DATA_BACKEND=supabase uses SupabaseRepository (repo/supabase.ts), where RLS
 * also enforces the per-user scope. Every method is scoped by userId.
 */
export interface Repository {
  getProfile(userId: string): Promise<Profile | null>;
  saveProfile(userId: string, profile: Profile): Promise<Profile>;

  listItems(userId: string): Promise<InventoryItem[]>;
  /** The user's own items (any status) with this barcode, newest first. */
  findItemsByBarcode(userId: string, barcode: string): Promise<InventoryItem[]>;
  getItem(userId: string, id: string): Promise<InventoryItem | null>;
  insertItem(item: InventoryItem): Promise<InventoryItem>;
  updateItem(userId: string, id: string, patch: Partial<InventoryItem>): Promise<InventoryItem | null>;
  deleteItem(userId: string, id: string): Promise<boolean>;

  getBarcode(code: string): Promise<BarcodeProduct | null>;
  putBarcode(product: BarcodeProduct): Promise<void>;

  listSavedRecipes(userId: string): Promise<SavedRecipe[]>;
  insertSavedRecipe(saved: SavedRecipe): Promise<SavedRecipe>;
  deleteSavedRecipe(userId: string, id: string): Promise<boolean>;
}
