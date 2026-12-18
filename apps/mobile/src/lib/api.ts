import { File } from 'expo-file-system';
import { apiErrorText } from '../i18n/core';
import { API_URL } from './config';
import type {
  BarcodeProduct, BarcodeSource, Dashboard, Item, ItemInput, Profile, RecognitionResponse, Recipe, RecipeResponse, SavedRecipe, ShelfLifeReference,
} from './types';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
  get isNetwork() {
    return this.status === 0;
  }
}

let tokenProvider: () => string | null = () => null;
export function setTokenProvider(fn: () => string | null) {
  tokenProvider = fn;
}
let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

async function request<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const token = tokenProvider();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 20_000);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers, signal: controller.signal });
  } catch (e) {
    console.warn(`[api] ${init.method ?? 'GET'} ${path} failed: ${(e as Error)?.message ?? String(e)}`);
    throw new ApiError(0, 'NETWORK', apiErrorText('NETWORK', undefined));
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok && !(res.status === 404 && body && body.found === false)) {
    if (res.status === 401) onUnauthorized();
    const e = body?.error ?? {};
    const code: string = e.code ?? 'HTTP_' + res.status;
    // Known codes are shown in the UI language; others fall back to the server's message.
    throw new ApiError(res.status, code, apiErrorText(code, e.message), e.details);
  }
  return body as T;
}

const json = (method: string, data?: unknown): RequestInit => ({ method, body: data === undefined ? undefined : JSON.stringify(data) });

export const api = {
  health: () => request<{ status: string; ai: string }>('/health', { timeoutMs: 5000 }),

  getProfile: () => request<Profile>('/api/v1/profile'),
  updateProfile: (p: Partial<Profile>) => request<Profile>('/api/v1/profile', json('PUT', p)),

  listItems: (q: { status?: string; zone?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]).toString();
    return request<Dashboard>(`/api/v1/items${qs ? '?' + qs : ''}`);
  },
  getItem: (id: string) => request<Item>(`/api/v1/items/${id}`),
  createItem: (i: ItemInput) => request<Item>('/api/v1/items', json('POST', i)),
  updateItem: (id: string, patch: Partial<ItemInput> & { status?: Item['status'] }) => request<Item>(`/api/v1/items/${id}`, json('PATCH', patch)),
  deleteItem: (id: string) => request<void>(`/api/v1/items/${id}`, { method: 'DELETE' }),

  lookupBarcode: (code: string) =>
    request<{ found: true; cached: boolean; source: BarcodeSource; product: BarcodeProduct } | { found: false; barcode: string }>(`/api/v1/barcodes/${code}`, { timeoutMs: 12_000 }),
  shelfLife: (category: string, zone: string, name?: string) =>
    request<ShelfLifeReference>(
      `/api/v1/references/shelf-life?category=${category}&zone=${zone}${name?.trim() ? `&name=${encodeURIComponent(name.trim().slice(0, 80))}` : ''}`,
    ),

  recognize: (photoUri: string) => {
    const fd = new FormData();
    // Expo's global fetch (expo/fetch) rejects React Native's { uri, name, type } file parts
    // ("Unsupported FormDataPart"), seen on device 2026-12-18. expo-file-system's File
    // implements Blob and is read into the multipart body.
    fd.append('photo', new File(photoUri) as unknown as Blob, 'photo.jpg');
    return request<RecognitionResponse>('/api/v1/recognitions', { method: 'POST', body: fd, timeoutMs: 30_000 });
  },
  // 40 s: the server may ask the model twice (15 s each) when every idea broke a diet rule (FR-F6-05).
  generateRecipes: (body: { itemIds?: string[]; confirmedIngredients?: { name: string; category?: string }[]; includeExpiringInventory?: boolean; count?: number }) =>
    request<RecipeResponse>('/api/v1/recipes/generate', { ...json('POST', body), timeoutMs: 40_000 }),
  listSaved: () => request<{ items: SavedRecipe[] }>('/api/v1/recipes/saved'),
  saveRecipe: (recipe: Recipe) => request<SavedRecipe>('/api/v1/recipes/saved', json('POST', { recipe })),
  unsaveRecipe: (id: string) => request<void>(`/api/v1/recipes/saved/${id}`, { method: 'DELETE' }),
};
