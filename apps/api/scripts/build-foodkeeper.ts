/**
 * Rebuild src/domain/foodkeeper-products.json from the official USDA FSIS FoodKeeper file.
 *
 *   1. Download https://www.fsis.usda.gov/shared/data/EN/foodkeeper.json in a browser
 *      (the FSIS server refuses some non-browser clients).
 *   2. cd apps/api && npx tsx scripts/build-foodkeeper.ts <path-to-foodkeeper.json> [--check]
 *
 * --check only recomputes and compares with the committed table (exit 1 on any difference).
 * The same rule was run in a browser on 2026-12-18 (docs/reference-data/foodkeeper/README.md);
 * both produce identical rows, verified by the SHA-256 of the compact rows array.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

type Cell = Record<string, unknown>;
type ZoneValue = [number, number] | 'use_by' | 'ripe' | 'indef' | 'no' | null;

const UNIT: Record<string, number> = { Days: 1, Weeks: 7, Months: 30, Years: 365, Hours: 0 };
const WORD: Record<string, ZoneValue> = {
  'Package use-by date': 'use_by',
  'When Ripe': 'ripe',
  Indefinitely: 'indef',
  'Not Recommended': 'no',
};

function zone(f: Record<string, unknown>, plain: string, dop: string): ZoneValue {
  for (const p of [plain, dop]) {
    const met = f[`${p}_Metric`] as string | null | undefined;
    if (met == null) continue;
    if (met in WORD) return WORD[met]!;
    const mn = f[`${p}_Min`] as number | null;
    const mx = (f[`${p}_Max`] as number | null) ?? mn;
    if (met in UNIT && mn != null) return [Math.round(mn * UNIT[met]!), Math.round(mx! * UNIT[met]!)];
  }
  return null;
}

export function buildRows(raw: { sheets: { name: string; data: Cell[][] }[] }) {
  const product = raw.sheets.find((s) => s.name === 'Product');
  if (!product) throw new Error('No "Product" sheet in this file');
  return product.data.map((r) => {
    const f = Object.assign({}, ...r) as Record<string, unknown>;
    return [
      f.ID,
      f.Category_ID,
      f.Name,
      f.Name_subtitle ?? null,
      zone(f, 'Pantry', 'DOP_Pantry'),
      zone(f, 'Refrigerate', 'DOP_Refrigerate'),
      zone(f, 'Freeze', 'DOP_Freeze'),
    ];
  });
}

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

if (process.argv[1]?.endsWith('build-foodkeeper.ts')) {
  const [path, flag] = process.argv.slice(2);
  if (!path) {
    console.error('Usage: npx tsx scripts/build-foodkeeper.ts <foodkeeper.json> [--check]');
    process.exit(2);
  }
  const text = readFileSync(path, 'utf8');
  const raw = JSON.parse(text);
  const rows = buildRows(raw);
  const rowsSha = sha(JSON.stringify(rows));
  const target = new URL('../src/domain/foodkeeper-products.json', import.meta.url);
  const current = JSON.parse(readFileSync(target, 'utf8'));
  console.log(`raw file sha256      ${sha(text)}`);
  console.log(`rows (${rows.length}) sha256    ${rowsSha}`);
  console.log(`committed rows sha256 ${current.rowsSha256}`);
  const same = rowsSha === current.rowsSha256 && rowsSha === sha(JSON.stringify(current.rows));
  if (flag === '--check') {
    console.log(same ? 'MATCH: committed table equals the official file under the documented rule' : 'DIFFERENT');
    process.exit(same ? 0 : 1);
  }
  const version = raw.sheets.find((s: { name: string }) => s.name === 'Version')?.data.map((r: Cell[]) => Object.assign({}, ...r)).find((v: Cell) => v.Current_Version === 'Yes');
  const meta = {
    ...current,
    fileName: raw.fileName,
    dataVersion: version?.Data_Version_Number ?? null,
    dataModified: version?.Modified_Date ?? null,
    downloadedAt: new Date().toISOString().slice(0, 10),
    rawSha256: sha(text),
    rowsSha256: rowsSha,
  };
  delete meta.rows;
  const body = Object.entries(meta).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  writeFileSync(target, `{\n${body},\n  "rows": [\n${rows.map((r) => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]\n}\n`);
  console.log(`Wrote ${target.pathname}`);
}
