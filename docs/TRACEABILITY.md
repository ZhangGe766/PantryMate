# Traceability (requirement → implementation → test)

Status key: **Auto** = covered by automated tests at 594dbbe · **Web** = exercised in the web-preview smoke run · **Device: NOT RUN** = needs a phone · **Blocked** = waiting on an external deliverable.

| Req | Implementation | Test / evidence | Status |
|---|---|---|---|
| FR-F1-01/02 register, login, persist | `mobile/src/lib/auth.tsx` (Supabase + dev adapters), `mobile/src/lib/supabase.ts`, `app/login.tsx`, `app/register.tsx` | web smoke; PoC-2 §7 phone steps | Web (dev); real Supabase Auth NOT RUN |
| FR-F1-03 401 on invalid token | `api/src/auth/index.ts`, `api/src/auth/supabaseVerifier.ts` | `api.inventory.test.ts` "auth boundary", `supabaseAuth.test.ts`, `scripts/poc-supabase.ts` | Auto PASS (local keys); real project NOT RUN |
| FR-F1-04/05 diet profile, Zod | `api/src/schemas` ProfileSchema, `app/settings/diet.tsx` | `api.inventory.test.ts` profile | Auto + Web |
| FR-F1-06 profile as hard constraint | `api/src/services/recipes.ts` prompt + `domain/dietRules.ts` | `api.ai.test.ts`, `dietRules.test.ts` | Auto |
| FR-F2-01/02/03 CRUD, zones, qty, consumed/discarded | `services/inventory.ts`, `app/item/*` | `api.inventory.test.ts`, web smoke | Auto + Web |
| FR-F2-04 live barcode scan | `app/scan/barcode.tsx` | PoC-3 | Device: NOT RUN |
| FR-F2-05 own items → cache → Open Food Facts | `services/barcode.ts` (ADR-029) | `api.barcode.test.ts`; `scripts/e2e-inventory.ts` | Auto; **live OFF PASS 2026-12-18** (memory backend, 7 real codes); real Supabase run NOT RUN |
| FR-F2-06 not found → manual with barcode, found again on rescan | `services/barcode.ts`, `app/scan/barcode.tsx`, `app/item/new.tsx` | `api.barcode.test.ts`; `e2e-inventory.ts` | Auto + live smoke |
| FR-F2-07 own data only | repo scoped by userId | `api.inventory.test.ts` "isolates users" | Auto (app level); RLS Blocked |
| FR-F3-01 confirmed expiry required | `ItemCreateSchema.expiryDate` | validation test | Auto |
| FR-F3-02 editable reference | `domain/shelfLife.ts`, `domain/foodkeeper.ts`, `foodkeeper-products.json` (USDA FoodKeeper v128), ItemForm "Suggest from storage reference" | `shelfLife.test.ts` (incl. table hash), `api.inventory.test.ts` | Auto; data imported from official file 2026-12-18 (ADR-030); device NOT RUN |
| FR-F3-03/04 urgency, colours, sort, zone filter | `domain/urgency.ts`, `ItemRow`, `inventory.tsx` | `urgency.test.ts`, web smoke | Auto + Web |
| FR-F3-05 ≤ 2 taps | Home is the dashboard (0 taps) | web smoke | Web |
| FR-F3-06 user time zone, today, missing date | `localDate`, `classifyExpiry` | `urgency.test.ts`, time-zone API test | Auto |
| FR-F4-01..06 reminders | `notifications/plan.ts`, `scheduler.ts` | `plan.test.ts`; PoC-5, N1–N6 | Planning Auto; Device: NOT RUN |
| FR-F4-07 resync on new device | `profile.tsx` → `resyncAll` | — | Device: NOT RUN |
| FR-F5-01 camera / library | `app/scan/photo.tsx` | PoC-3 | Device: NOT RUN |
| FR-F5-02 compress < 1 MB, Sharp | `mobile/src/lib/image.ts`, `services/recognition.ts` | `api.ai.test.ts` (server side) | Server Auto; client Device: NOT RUN |
| FR-F5-03 Storage + Gemini | `GeminiProvider`, `supabasePhotoStore` | PoC-4 / PoC-2 | PoC-4 PASS / PoC-2 NOT RUN |
| FR-F5-04 Zod + fallback | `services/aiCall.ts` | `api.ai.test.ts` | Auto (test doubles) |
| FR-F5-05/06 review before save, zone + date | `app/scan/confirm.tsx` | web smoke (empty state only) | Partly Web; Device: NOT RUN |
| FR-F5-07 confirmed items to recipes | confirm → `recipes/results` | `api.ai.test.ts` confirmedIngredients | Auto |
| FR-F5-08 no freshness/expiry from photo | recognition prompt, UI copy | `api.ai.test.ts` prompt assertion | Auto |
| FR-F6-01..04 selection, prompt, schema, expiring-first | `recipes.tsx`, `services/recipes.ts` | `api.ai.test.ts`, web smoke | Auto + Web (mock AI) |
| FR-F6-05 rule check removes violations | `postProcessRecipe` | `api.ai.test.ts`, `dietRules.test.ts` | Auto |
| FR-F6-06 favourites | `/recipes/saved`, `favorites.tsx` | `api.ai.test.ts`, web smoke | Auto + Web |
| FR-F6-07 timeout/error retry | `aiCall.ts`, `ErrorBox` retry | `api.ai.test.ts` 502/504 | Auto |
| FR-F6-08 "please verify" flag | `dietRules.ts` uncertain level | `api.ai.test.ts` | Auto |
| NFR-01 keys only on server | Gemini only in `apps/api`; mobile `.env` holds URL only | code review | Auto (CI has no key) |
| NFR-04/05 latency | AI log JSONL | PoC-4 / Track 1–2 | NOT RUN |
| NFR-09 coverage ≥ 80 % | vitest coverage | unit record | Auto 98.25 % lines |
| NFR-10 rate limit | express-rate-limit on AI routes | `api.ai.test.ts` 429 | Auto |
