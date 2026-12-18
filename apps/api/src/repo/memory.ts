import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Profile } from '../schemas/index.js';
import type { BarcodeProduct, InventoryItem, Repository, SavedRecipe } from './types.js';

interface State {
  profiles: Record<string, Profile>;
  items: InventoryItem[];
  barcodes: Record<string, BarcodeProduct>;
  saved: SavedRecipe[];
}

/**
 * In-memory repository for development and tests.
 * If `file` is given, state is loaded from / written to that JSON file so the dev
 * server keeps data between restarts. Not for production use.
 */
export class MemoryRepository implements Repository {
  private s: State = { profiles: {}, items: [], barcodes: {}, saved: [] };

  constructor(private file?: string) {
    if (file && existsSync(file)) {
      this.s = { ...this.s, ...JSON.parse(readFileSync(file, 'utf8')) };
    }
  }

  private persist() {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(this.s, null, 2));
  }

  async getProfile(userId: string) {
    return this.s.profiles[userId] ?? null;
  }
  async saveProfile(userId: string, profile: Profile) {
    this.s.profiles[userId] = profile;
    this.persist();
    return profile;
  }

  async listItems(userId: string) {
    return this.s.items.filter((i) => i.userId === userId).map((i) => ({ ...i }));
  }
  async findItemsByBarcode(userId: string, barcode: string) {
    return this.s.items
      .filter((i) => i.userId === userId && i.barcode === barcode)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((i) => ({ ...i }));
  }
  async getItem(userId: string, id: string) {
    const it = this.s.items.find((i) => i.id === id && i.userId === userId);
    return it ? { ...it } : null;
  }
  async insertItem(item: InventoryItem) {
    this.s.items.push({ ...item });
    this.persist();
    return { ...item };
  }
  async updateItem(userId: string, id: string, patch: Partial<InventoryItem>) {
    const idx = this.s.items.findIndex((i) => i.id === id && i.userId === userId);
    if (idx < 0) return null;
    const next = { ...this.s.items[idx]!, ...patch, id, userId };
    this.s.items[idx] = next;
    this.persist();
    return { ...next };
  }
  async deleteItem(userId: string, id: string) {
    const before = this.s.items.length;
    this.s.items = this.s.items.filter((i) => !(i.id === id && i.userId === userId));
    this.persist();
    return this.s.items.length < before;
  }

  async getBarcode(code: string) {
    return this.s.barcodes[code] ?? null;
  }
  async putBarcode(product: BarcodeProduct) {
    this.s.barcodes[product.barcode] = product;
    this.persist();
  }

  async listSavedRecipes(userId: string) {
    return this.s.saved.filter((r) => r.userId === userId);
  }
  async insertSavedRecipe(saved: SavedRecipe) {
    this.s.saved.push(saved);
    this.persist();
    return saved;
  }
  async deleteSavedRecipe(userId: string, id: string) {
    const before = this.s.saved.length;
    this.s.saved = this.s.saved.filter((r) => !(r.id === id && r.userId === userId));
    this.persist();
    return this.s.saved.length < before;
  }
}
