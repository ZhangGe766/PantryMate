# USDA FoodKeeper reference data (ADR-030)

| Item | Value |
|---|---|
| Publisher | USDA Food Safety and Inspection Service (FSIS), U.S. government work |
| Dataset | FoodKeeper data, English JSON — catalog: https://catalog.data.gov/dataset/fsis-foodkeeper-data |
| File URL | https://www.fsis.usda.gov/shared/data/EN/foodkeeper.json |
| `fileName` inside the file | `FMA-Data-v128.xlsx` |
| Data version | 128 (`Current_Version = Yes`, modified 09-06-2018) |
| Downloaded | 2026-12-18, in the Claude desktop browser pane on the developer's PC (the FSIS server refused the cloud container) |
| Raw file size / SHA-256 | 631,732 characters · `037df0d301126acd8a48824506f04d49d8be1a1144b81fa69e4170228dc2e91a` (SHA-256 of the page text) |
| Product rows | 661 |
| Compact rows SHA-256 | `d1ba528d5921fa4d8efbf3acaffc291e8fe743acea22581ad181976f4bc5b34d` (SHA-256 of `JSON.stringify(rows)`) |
| Committed table | `apps/api/src/domain/foodkeeper-products.json` |

The raw file is not committed (632 KB). The committed table keeps only the columns the app uses.

## Conversion rule

For each product and each storage zone (Pantry, Refrigerate → fridge, Freeze → freezer):

1. Use the plain columns (`Pantry_Min/Max/Metric`, …) when their metric is set; otherwise the
   "from date of purchase" columns (`DOP_Pantry_…`, …).
2. Days = 1, Weeks = 7, Months = 30, Years = 365, Hours = 0 (same day). Max defaults to Min.
3. `Package use-by date` → `"use_by"`, `When Ripe` → `"ripe"`, `Indefinitely` → `"indef"`,
   `Not Recommended` → `"no"`, no metric → `null`.
4. "After opening" and "after thawing" columns are not used (the app records unopened items).

Row format: `[id, foodkeeperCategoryId, name, subtitle, pantry, fridge, freezer]`.

## How the table was produced and checked

The rule above was run as JavaScript on the downloaded file in the browser, then the rows were
copied into the repository in three parts. Each part and the whole table were checked by SHA-256
against the browser's result (all equal: parts `d30e42b3…`, `bac0dfb1…`, `d498fa50…`; whole table
`d1ba528d…`). The unit test `test/shelfLife.test.ts` re-checks the whole-table hash on every run.

To re-check or rebuild from a fresh download:

```bash
cd apps/api
npx tsx scripts/build-foodkeeper.ts path/to/foodkeeper.json --check   # compare only
npx tsx scripts/build-foodkeeper.ts path/to/foodkeeper.json           # rewrite the table
```

Browser code that was run (for the record):

```js
const raw = document.body.innerText; const d = JSON.parse(raw);
const flat = r => Object.assign({}, ...r);
const U = {Days:1, Weeks:7, Months:30, Years:365, Hours:0};
const S = {'Package use-by date':'use_by','When Ripe':'ripe','Indefinitely':'indef','Not Recommended':'no'};
// r = [ID, Category_ID, Name, Name_subtitle, Keywords, Pantry_Min, Pantry_Max, Pantry_Metric, DOP_Pantry_Min, …, DOP_Freeze_Metric]
function z(r, i){ for (const b of [i, i+3]) { const mn=r[b], mx=r[b+1], met=r[b+2]; if (met==null) continue;
  if (met in S) return S[met]; if (met in U && mn!=null) return [Math.round(mn*U[met]), Math.round((mx ?? mn)*U[met])]; } return null; }
// rows = [ID, Category_ID, Name, Name_subtitle, z(Pantry), z(Refrigerate), z(Freeze)]
```

## Limits (say these in the defense)

- FoodKeeper figures are storage-quality guidance for typical products, **not** a food-safety
  guarantee and not specific to a brand or to Thai products. The app always asks the user to
  confirm the date and shows "check the package date and the food itself".
- Matching is by English item name (all words of the FoodKeeper product name must appear in the
  item name, within compatible categories). Thai names or unusual names fall back to the
  category estimate, which is clearly labelled as *not* FoodKeeper data.
- Version 128 (2018) is the current version published at the URL above on the download date.
