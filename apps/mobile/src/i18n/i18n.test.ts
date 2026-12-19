import { describe, expect, it } from 'vitest';
import { planReminders, reminderSignature } from '../notifications/plan';
import { apiErrorText, CATALOGUES, formatDate, joinList, LOCALES, pickLocale } from './core';
import { en } from './en';

/** Walk a catalogue: every leaf as [path, value]. Functions are called with sample arguments. */
function leaves(o: unknown, path = ''): [string, unknown][] {
  if (o && typeof o === 'object' && !Array.isArray(o)) return Object.entries(o).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  if (Array.isArray(o)) return o.flatMap((v, i) => leaves(v, `${path}[${i}]`));
  return [[path, o]];
}
const keys = (o: unknown) => leaves(o).map(([k]) => k).sort();
/** Every text a catalogue can produce, with functions called on sample values. */
function allText(o: unknown): string[] {
  return leaves(o).flatMap(([k, v]) => {
    if (typeof v === 'string') return [v];
    if (typeof v !== 'function') return [];
    if (k === 'shelfNote') {
      return (['days', 'use_by', 'ripe', 'indef', 'not_recommended', 'none'] as const).flatMap((status) =>
        (['product', 'category', 'none'] as const).map((basis) => (v as typeof en.shelfNote)({ basis, status, days: 3, maxDays: 5, product: 'Milk', zone: 'fridge' })),
      );
    }
    const fn = v as (...a: unknown[]) => unknown;
    // Number arguments first (counts, days); text-only functions (names) get strings.
    try {
      return [String(fn(2, 3, 9))];
    } catch {
      return [String(fn('Milk', 'Brand'))];
    }
  });
}

describe('UI languages (ADR-034)', () => {
  it('zh and th have exactly the same keys as en', () => {
    for (const l of LOCALES) expect(keys(CATALOGUES[l]), l).toEqual(keys(en));
  });

  it('no text is empty and placeholders are filled', () => {
    for (const l of LOCALES) {
      for (const s of allText(CATALOGUES[l])) {
        expect(s.trim().length, l).toBeGreaterThan(0);
        expect(s, l).not.toMatch(/undefined|\[object|NaN/);
      }
    }
  });

  it('never claims food is safe to eat (only the negated disclaimer may mention it)', () => {
    const claims: Record<string, RegExp> = { en: /safe to eat/i, zh: /安全食用/, th: /ปลอดภัยต่อการรับประทาน/ };
    const negation: Record<string, RegExp> = { en: /does not judge/, zh: /不判断/, th: /ไม่ได้ตัดสิน/ };
    for (const l of LOCALES) {
      const hits = allText(CATALOGUES[l]).filter((s) => claims[l]!.test(s));
      expect(hits.length, l).toBe(1);
      expect(hits[0], l).toMatch(negation[l]!);
    }
  });

  it('follows the phone language, falling back to English', () => {
    expect(pickLocale(['zh-Hans-CN'])).toBe('zh');
    expect(pickLocale(['zh-TW'])).toBe('zh');
    expect(pickLocale(['th-TH'])).toBe('th');
    expect(pickLocale(['fr-FR', 'th-TH'])).toBe('th');
    expect(pickLocale(['fr-FR'])).toBe('en');
    expect(pickLocale([])).toBe('en');
    expect(pickLocale([null, undefined])).toBe('en');
  });

  it('formats dates the way each language writes them (Gregorian year)', () => {
    expect(formatDate('2026-12-18', 'en')).toBe('18 Dec 2026');
    expect(formatDate('2026-12-18', 'zh')).toBe('2026年12月18日');
    expect(formatDate('2026-12-18', 'th')).toBe('18 ธ.ค. 2026');
    expect(formatDate('2027-01-05', 'th')).toBe('5 ม.ค. 2027');
    expect(formatDate('not a date', 'zh')).toBe('not a date');
    expect(joinList(['a', 'b'], 'zh')).toBe('a、b');
    expect(joinList(['a', 'b'], 'th')).toBe('a, b');
  });

  it('translates API errors by code and keeps unknown server messages', () => {
    expect(apiErrorText('AI_TIMEOUT', 'x', 'zh')).toContain('超时');
    expect(apiErrorText('NETWORK', undefined, 'th')).toBe(CATALOGUES.th.errors.network);
    expect(apiErrorText('SOMETHING_NEW', 'Server said this', 'zh')).toBe('Server said this');
    expect(apiErrorText('SOMETHING_NEW', undefined, 'th')).toBe(CATALOGUES.th.errors.generic);
  });

  it('writes reminders in the chosen language, and a language change reschedules them', () => {
    const item = { id: 'i1', name: 'Milk', expiryDate: '2026-12-25', status: 'active' as const };
    const s = { leadDays: 3, onExpiryDay: true, hour: 9 };
    const now = new Date(2026, 11, 18, 12);
    expect(planReminders(item, s, now)[0]!.title).toBe('Milk expires in 3 days');
    expect(planReminders(item, { ...s, locale: 'zh' }, now).map((r) => r.title)).toEqual(['Milk 将在 3 天后到期', 'Milk 今天到期']);
    expect(planReminders(item, { ...s, locale: 'th' }, now)[1]!.body).toBe('โปรดตรวจสภาพอาหารก่อนใช้');
    expect(reminderSignature(item, { ...s, locale: 'zh' })).not.toBe(reminderSignature(item, { ...s, locale: 'th' }));
    expect(reminderSignature(item, s)).toBe(reminderSignature(item, { ...s, locale: 'en' }));
  });
});
