import { CATEGORIES, type Category } from '../domain/constants.js';

/**
 * Track 1 (proposal §3.9, Table 3.7) scoring for AI ingredient recognition.
 * Pure functions so the numbers in a benchmark record can be recomputed from the saved raw
 * outputs and labels with `npm run bench:recognition -- --rescore <result.json>`.
 *
 * Matching rule (documented in docs/test-records/ai-benchmark/README.md):
 * - names are normalised (lower case, trimmed, punctuation removed, simple plural → singular);
 * - a prediction matches a ground-truth item if its normalised name equals the item's name or one
 *   of its labelled aliases ("semantic match" is decided by the labeller through aliases, not by code);
 * - one-to-one, greedy in label order; duplicates of an already matched item count as false positives.
 * Category accuracy = matched pairs whose predicted category equals the labelled category / matched pairs.
 */
export interface LabelItem {
  name: string;
  category: Category;
  aliases?: string[];
}
export type Labels = Record<string, LabelItem[]>;
export interface Prediction {
  name: string;
  category: string;
}

export function normaliseName(s: string): string {
  let n = s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/[\s-]+/g, ' ').trim();
  n = n
    .split(' ')
    .map((w) => (w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 4 && /(ches|shes|oes|xes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join(' ');
  return n;
}

export interface PhotoScore {
  file: string;
  truth: number;
  predicted: number;
  tp: number;
  fp: number;
  fn: number;
  categoryCorrect: number;
  matches: { predicted: string; label: string; predictedCategory: string; labelCategory: string }[];
  falsePositives: string[];
  missed: string[];
}

export function scorePhoto(file: string, truth: LabelItem[], predicted: Prediction[]): PhotoScore {
  const used = new Set<number>();
  const matches: PhotoScore['matches'] = [];
  const falsePositives: string[] = [];
  for (const p of predicted) {
    const pn = normaliseName(p.name);
    const idx = truth.findIndex((t, i) => !used.has(i) && [t.name, ...(t.aliases ?? [])].some((a) => normaliseName(a) === pn));
    if (idx < 0) {
      falsePositives.push(p.name);
      continue;
    }
    used.add(idx);
    matches.push({ predicted: p.name, label: truth[idx]!.name, predictedCategory: p.category, labelCategory: truth[idx]!.category });
  }
  const missed = truth.filter((_, i) => !used.has(i)).map((t) => t.name);
  return {
    file,
    truth: truth.length,
    predicted: predicted.length,
    tp: matches.length,
    fp: falsePositives.length,
    fn: missed.length,
    categoryCorrect: matches.filter((m) => m.predictedCategory === m.labelCategory).length,
    matches,
    falsePositives,
    missed,
  };
}

export interface CallRecord {
  file: string;
  ok: boolean;
  latencyMs: number | null;
  strictValid: boolean;
  items: Prediction[];
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 10000) / 100 : null);
const round = (x: number) => Math.round(x * 100) / 100;

export function p95(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)]!;
}

export const TARGETS = { precision: 85, recall: 80, f1: 82, categoryAccuracy: 90, jsonValidity: 100, meanMs: 5000, p95Ms: 10000 } as const;

/** Micro-averaged dataset metrics. A failed call counts as 0 predictions (all its labels missed). */
export function scoreDataset(labels: Labels, calls: CallRecord[]) {
  const photos = calls.filter((c) => labels[c.file]).map((c) => scorePhoto(c.file, labels[c.file]!, c.ok ? c.items : []));
  const unlabelled = calls.filter((c) => !labels[c.file]).map((c) => c.file);
  const tp = photos.reduce((a, p) => a + p.tp, 0);
  const fp = photos.reduce((a, p) => a + p.fp, 0);
  const fn = photos.reduce((a, p) => a + p.fn, 0);
  const cat = photos.reduce((a, p) => a + p.categoryCorrect, 0);
  const precision = pct(tp, tp + fp);
  const recall = pct(tp, tp + fn);
  const f1 = precision != null && recall != null && precision + recall > 0 ? round((2 * precision * recall) / (precision + recall)) : null;
  const scored = calls.filter((c) => labels[c.file]);
  const lat = scored.filter((c) => c.ok && c.latencyMs != null).map((c) => c.latencyMs!);
  const meanMs = lat.length ? Math.round(lat.reduce((a, b) => a + b, 0) / lat.length) : null;
  const metrics = {
    photos: photos.length,
    labelledItems: tp + fn,
    tp,
    fp,
    fn,
    precision,
    recall,
    f1,
    categoryAccuracy: pct(cat, tp),
    /** Calls whose output passed the strict Zod schema with no repair. */
    jsonValidity: pct(scored.filter((c) => c.ok && c.strictValid).length, scored.length),
    /** Calls that returned a usable (possibly leniently repaired) answer, i.e. no crash / 5xx. */
    usableRate: pct(scored.filter((c) => c.ok).length, scored.length),
    meanMs,
    p95Ms: p95(lat),
    maxMs: lat.length ? Math.max(...lat) : null,
  };
  const pass = {
    precision: metrics.precision != null && metrics.precision >= TARGETS.precision,
    recall: metrics.recall != null && metrics.recall >= TARGETS.recall,
    f1: metrics.f1 != null && metrics.f1 >= TARGETS.f1,
    categoryAccuracy: metrics.categoryAccuracy != null && metrics.categoryAccuracy >= TARGETS.categoryAccuracy,
    jsonValidity: metrics.jsonValidity === 100,
    meanMs: metrics.meanMs != null && metrics.meanMs <= TARGETS.meanMs,
    p95Ms: metrics.p95Ms != null && metrics.p95Ms <= TARGETS.p95Ms,
  };
  return { metrics, pass, targets: TARGETS, photos, unlabelled };
}

/** Validate a labels file; returns readable problems (empty = OK). */
export function checkLabels(raw: unknown): string[] {
  const problems: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ['labels must be an object: { "photo.jpg": [ { "name", "category", "aliases"? } ] }'];
  for (const [file, items] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(items)) {
      problems.push(`${file}: value must be an array`);
      continue;
    }
    items.forEach((it, i) => {
      const o = it as Partial<LabelItem>;
      if (!o || typeof o.name !== 'string' || !o.name.trim()) problems.push(`${file}[${i}]: missing name`);
      if (!CATEGORIES.includes(o?.category as Category)) problems.push(`${file}[${i}]: category must be one of ${CATEGORIES.join(', ')}`);
      if (o?.aliases && (!Array.isArray(o.aliases) || o.aliases.some((a) => typeof a !== 'string'))) problems.push(`${file}[${i}]: aliases must be strings`);
    });
  }
  return problems;
}
