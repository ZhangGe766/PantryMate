# W4–7 inventory business flow — in-memory backend + LIVE Open Food Facts

> This is a **smoke run on the in-memory repository with a development token**. It proves the
> API flow and the live Open Food Facts integration. It is **not** evidence for Supabase; the same
> script against the real Supabase project is a separate record (NOT RUN yet).

- Date: 2026-12-18 (user-local today = 2026-12-18, Asia/Bangkok)
- Commit: `7845b61` for runs 1–2; `15f7378` content for run 3 (run before that commit was created, same files)
- Environment: cloud dev container, Linux x86_64, Node v22.23.5, outbound HTTPS through the agent proxy
- Command: `cd apps/api && NODE_USE_ENV_PROXY=1 E2E_BACKEND=memory npx tsx scripts/e2e-inventory.ts`
- Script: [`apps/api/scripts/e2e-inventory.ts`](../../../apps/api/scripts/e2e-inventory.ts)
- Raw output: [run 1](../raw/2026-12-18/e2e-inventory-memory-2026-12-18T15-56-16-488Z.json), [run 2](../raw/2026-12-18/e2e-inventory-memory-2026-12-18T15-56-24-022Z.json), [run 3](../raw/2026-12-18/e2e-inventory-memory-2026-12-18T16-03-43-694Z.json)

## Runs

| Run | Checks | Result | Note |
|---|---|---|---|
| 1 | 39 | **FAIL 31/39** | all 8 Open Food Facts lookups → 502 in ~7 ms. Cause: Node's built-in `fetch` ignores `HTTPS_PROXY` in this container, so no request left the machine. Not an app defect; the app correctly returned `LOOKUP_UNAVAILABLE` with the barcode kept. Fix: run with `NODE_USE_ENV_PROXY=1`. |
| 2 | 39 | PASS 39/39 | same code, proxy enabled |
| 3 | 41 | **PASS 41/41** | + 2 FoodKeeper reference checks (ADR-030) |

## What run 3 covered (all PASS)

Profile: diet/allergy save and re-read; unknown diet → 400; bad time zone → 400.
Reference: category estimate (dairy/fridge 7 days, labelled *not FoodKeeper*); FoodKeeper product
"Greek yogurt" → Yogurt 7–14 days, suggested today+7, `verified:true`; Milk/fridge → use-by, no date;
meat/pantry → no reference.
CRUD: 5 items across Fridge/Freezer/Pantry; invalid zone, impossible date (2027-02-30) and missing
date → 400.
Dashboard: yesterday → Expired (−1); today → Expiring Soon (0); today+3 → Expiring Soon (3);
today+4 → Fresh (4); nearest expiry first; counts +1/+2/+2; Fridge filter only fridge items.
Edit/close: quantity 7.5; date edit re-classifies to Expiring Soon; consumed and discarded leave the
active list and appear in history; closed item edit → 409; delete → 204 then 404.
Barcode: invalid check digit → 400; live lookups below; manual entry keeps the barcode; rescan finds
the user's own item (`my_items`).

## Live Open Food Facts lookups (run 3)

| Barcode | Call | HTTP | Source | Name / category | ms |
|---|---|---|---|---|---|
| 3017620422003 (control) | 1 | 200 | openfoodfacts | Nutella / condiments_sauces | 982 |
| 3017620422003 | 2 | 200 | cache | Nutella | 4 |
| 8851959143711 | 1 | 404 | — | not in OFF | 133 |
| 8858223030586 | 1 | 404 | — | not in OFF | 125 |
| 8850389115572 | 1 | 200 | openfoodfacts | น้ำผสมวิตามินบี (vitamin B water) / beverages | 130 |
| 8850389115589 | 1 | 404 | — | not in OFF | 143 |
| 6911657934553 | 1 | 404 | — | not in OFF | 128 |
| 6914036011500 | 1 | 404 | — | not in OFF | 125 |
| 8851959143711 | 2 | 200 | my_items | (the item saved manually in this run) | 3 |

## Finding

Only **1 of the 6 real Thai retail barcodes from PoC-3 (17 %)** is in Open Food Facts. For the target
users most scans will end in manual entry. This is why ADR-029 adds the user's own items as the first
lookup tier: after one manual entry, the next scan of the same product is filled in. The hit rate is
measured on 6 codes only and is not a general statistic. The returned Thai name was not translated.

## Not covered here

- Real Supabase (RLS, Postgres types) — run `npm run e2e:inventory` on the PC (NOT RUN).
- Phone UI — manual add → dashboard on the device (NOT RUN).
