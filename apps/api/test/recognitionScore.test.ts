import { describe, expect, it } from 'vitest';
import { checkLabels, normaliseName, p95, scoreDataset, scorePhoto, type Labels } from '../src/eval/recognitionScore.js';

describe('Track 1 recognition scoring', () => {
  it('normalises case, punctuation and simple plurals', () => {
    expect(normaliseName('  Tomatoes ')).toBe('tomato');
    expect(normaliseName('Cherries')).toBe('cherry');
    expect(normaliseName('Eggs')).toBe('egg');
    expect(normaliseName('peaches')).toBe('peach');
    expect(normaliseName('Chicken-Breast')).toBe('chicken breast');
    expect(normaliseName('glass')).toBe('glass');
  });

  it('matches one-to-one by name or labelled alias; duplicates are false positives', () => {
    const s = scorePhoto('a.jpg', [{ name: 'scallion', category: 'vegetables', aliases: ['green onion', 'spring onion'] }, { name: 'egg', category: 'eggs' }], [
      { name: 'Green onions', category: 'vegetables' },
      { name: 'eggs', category: 'dairy' },
      { name: 'egg', category: 'eggs' },
      { name: 'plate', category: 'other' },
    ]);
    expect(s).toMatchObject({ tp: 2, fp: 2, fn: 0, categoryCorrect: 1 });
    expect(s.falsePositives).toEqual(['egg', 'plate']);
  });

  it('computes micro precision/recall/F1, category accuracy, JSON validity and latency', () => {
    const labels: Labels = {
      'a.jpg': [{ name: 'apple', category: 'fruits' }, { name: 'milk', category: 'dairy' }],
      'b.jpg': [{ name: 'carrot', category: 'vegetables' }],
      'c.jpg': [{ name: 'banana', category: 'fruits' }],
    };
    const r = scoreDataset(labels, [
      { file: 'a.jpg', ok: true, latencyMs: 3000, strictValid: true, items: [{ name: 'apple', category: 'fruits' }, { name: 'milk', category: 'beverages' }, { name: 'bowl', category: 'other' }] },
      { file: 'b.jpg', ok: true, latencyMs: 5000, strictValid: false, items: [{ name: 'carrots', category: 'vegetables' }] },
      { file: 'c.jpg', ok: false, latencyMs: null, strictValid: false, items: [] },
      { file: 'x.jpg', ok: true, latencyMs: 100, strictValid: true, items: [] },
    ]);
    expect(r.metrics).toMatchObject({ photos: 3, tp: 3, fp: 1, fn: 1, precision: 75, recall: 75, f1: 75, categoryAccuracy: 66.67, jsonValidity: 33.33, usableRate: 66.67, meanMs: 4000, p95Ms: 5000 });
    expect(r.unlabelled).toEqual(['x.jpg']);
    expect(r.pass).toMatchObject({ precision: false, meanMs: true, p95Ms: true, jsonValidity: false });
  });

  it('p95 uses the nearest-rank method', () => {
    expect(p95(Array.from({ length: 20 }, (_, i) => i + 1))).toBe(19);
    expect(p95([])).toBeNull();
  });

  it('reports label file problems', () => {
    expect(checkLabels({ 'a.jpg': [{ name: 'apple', category: 'fruits' }] })).toEqual([]);
    expect(checkLabels({ 'a.jpg': [{ name: '', category: 'fruit' }] })).toHaveLength(2);
    expect(checkLabels([])).toHaveLength(1);
    expect(checkLabels({ 'a.jpg': 'apple' })).toEqual(['a.jpg: value must be an array']);
  });
});
