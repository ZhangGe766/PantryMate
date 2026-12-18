# PantryMate REST API (v1)

- Implementation: `apps/api/src/routes/index.ts`, schemas in `apps/api/src/schemas/index.ts` (the source of truth; this page mirrors commit 594dbbe).
- Base path `/api/v1`. All routes except `GET /health` need `Authorization: Bearer <token>`.
  - Today: development tokens `dev.<userId>` (`AUTH_MODE=dev`, insecure, refused in production).
  - `AUTH_MODE=supabase`: Supabase Auth access token, verified against the project's JWKS (ES256/RS256; `iss`, `aud`=`authenticated`, `exp`, `sub`). Same header; invalid/expired/forged → 401 `UNAUTHENTICATED`.
- Error body: `{ "error": { "code": string, "message": string, "details"?: any } }`

| Status | When |
|---|---|
| 400 | Zod validation (`VALIDATION_ERROR`), malformed JSON (`INVALID_JSON`), bad barcode (`INVALID_BARCODE`), bad image (`INVALID_IMAGE`), no photo (`PHOTO_REQUIRED`), unknown item id (`UNKNOWN_ITEM`), only expired items selected (`NO_USABLE_INGREDIENTS`) |
| 401 | Missing / invalid token (`UNAUTHENTICATED`) |
| 404 | Not found; barcode not found returns `{ found:false, barcode }` |
| 409 | Editing a consumed/discarded item (`ITEM_CLOSED`) |
| 413 / 415 | Upload larger than 8 MB / not an image |
| 429 | AI rate limit (default 10 requests per minute per user) |
| 502 | Open Food Facts unavailable (`LOOKUP_UNAVAILABLE`, keeps `details.barcode`); AI unusable after one retry (`AI_UNAVAILABLE`) |
| 503 | AI provider overloaded (HTTP 503/429 from Gemini after one back-off retry) (`AI_BUSY`) |
| 504 | AI timeout (`AI_TIMEOUT`, default 15 s) |

## Health
`GET /health` → `{ status:"ok", ai:"mock"|"gemini", auth, time }`

## F1 Profile
`GET /profile` → Profile (defaults if never saved)
`PUT /profile` (partial; omitted fields are kept)

```ts
Profile = {
  displayName: string; allergies: ("peanuts"|"tree_nuts"|"dairy"|"eggs"|"gluten"|"soy"|"fish"|"shellfish"|"sesame")[];
  diets: ("vegetarian"|"vegan"|"halal"|"low_carb")[]; timezone: string /* IANA */;
  notifyLeadDays: 0..14; notifyOnExpiryDay: boolean; notifyHour: 0..23;
}
```

## F2/F3 Inventory
`GET /items?status=active|consumed|discarded|all&zone=fridge|freezer|pantry` →
`{ today, timezone, counts:{expired,expiring_soon,fresh,no_date}, items: ItemView[] }` sorted by nearest expiry. `counts` only counts active items.

`POST /items` (201), `GET /items/:id`, `PATCH /items/:id` (partial, `status` to mark consumed/discarded), `DELETE /items/:id` (204)

```ts
ItemCreate = { name; category: Category; quantity > 0; unit = "pcs"; zone; expiryDate: "YYYY-MM-DD" /* required, user-confirmed */;
               expirySource: "printed"|"reference"|"manual" = "manual"; brand?; barcode?; notes? }
ItemView = ItemCreate & { id; status; createdAt; updatedAt; urgency: "expired"|"expiring_soon"|"fresh"|"no_date"; daysLeft: number|null }
Category = vegetables | fruits | dairy | eggs | meat | poultry | seafood | bakery | grains_pasta | canned_jarred
         | condiments_sauces | snacks | beverages | frozen_prepared | leftovers | other
```

Urgency rule (ADR-012/ADR-021): `daysLeft = expiryDate − today`, where *today* is the calendar date in the user's time zone. `< 0` expired, `0..3` expiring soon (expires today counts as expiring soon), `> 3` fresh.

`GET /references/shelf-life?category=&zone=&name=&from=YYYY-MM-DD` (`name` optional, ≤ 80 chars; ADR-030)
→ `{ category, zone, basis:'product'|'category'|'none', status:'days'|'use_by'|'ripe'|'indef'|'not_recommended'|'none', days|null, maxDays|null, product:{id,name,subtitle}|null, note, from, suggestedExpiryDate|null, source }`
- `basis:'product'`: matched a USDA FoodKeeper v128 product; `days` = shorter end of the range; `source = { name:'USDA FSIS FoodKeeper', version:128, modified, url, rowsSha256, verified:true }`
- `basis:'category'`: general estimate; `source = { name:'PantryMate category estimate (not item-specific, not FoodKeeper)', verified:false }`
- `suggestedExpiryDate` is null whenever `days` is null (use the package date / user enters the date)

## F2 Barcode
`GET /barcodes/:code` (EAN-8/UPC-A/EAN-13/GTIN-14 with valid check digit)
Lookup order (ADR-029): the caller's own earlier items with this barcode → shared cache → Open Food Facts.
- 200 `{ found:true, cached:boolean, source:'my_items'|'cache'|'openfoodfacts', product:{ barcode, name, brand?, category, zone?, unit?, source, fetchedAt } }` (`zone`/`unit` only for `my_items`)
- 404 `{ found:false, barcode }` → app opens manual entry with the barcode kept
- 502 `LOOKUP_UNAVAILABLE` → same manual fallback

## F5 Recognition
`POST /recognitions` multipart field `photo` (JPEG/PNG/WebP/HEIC ≤ 8 MB). Server re-encodes to JPEG ≤ 1024 px.
→ `{ items:[{ name, category, confidence? }], source, model, latencyMs, strictValid, imageBytes, photoPath|null, requiresConfirmation:true }`
Empty `items` is a valid answer (app offers retake/manual entry).

## F6 Recipes
`POST /recipes/generate` `{ itemIds?: string[]; confirmedIngredients?: {name, category?}[]; count?: 1..5 = 3 }`
→ `{ recipes: Recipe[], rejectedCount, rejected:[{title, reasons}], excludedExpired: string[], source, model, latencyMs, strictValid, disclaimer }`

```ts
Recipe = { id; title; rationale; estimatedMinutes; servings;
  ingredients:{ name; quantity; fromInventory }[]; usesInventory: string[]; usesExpiring: string[];
  missingIngredients: string[]; substitutions:{ ingredient; substitute }[]; steps: string[];
  inventoryMatches:{ name; itemId }[]; needsVerification: boolean; verificationNotes: string[]; source }
```
Expired items are excluded; recipes using more expiring items are listed first; recipes violating allergies/diet are removed, uncertain ones get `needsVerification`.

`GET /recipes/saved` → `{ items: { id, recipe, createdAt }[] }` · `POST /recipes/saved { recipe }` (201, or 200 if already saved) · `DELETE /recipes/saved/:id` (204)
