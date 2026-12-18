import { describe, expect, it } from 'vitest';
import { addDays, classifyExpiry, compareByExpiry, daysBetween, isIsoDate, isValidTimeZone, localDate, urgencyRank } from '../src/domain/urgency.js';

describe('urgency (F3)', () => {
  const today = '2026-12-18';
  it.each([
    ['2026-12-17', 'expired', -1],
    ['2026-12-18', 'expiring_soon', 0], // expires today → still Expiring Soon
    ['2026-12-21', 'expiring_soon', 3], // boundary: 3 days is Expiring Soon
    ['2026-12-22', 'fresh', 4],
  ])('%s → %s', (date, urgency, daysLeft) => {
    expect(classifyExpiry(date, today)).toEqual({ urgency, daysLeft });
  });

  it('missing or invalid date → no_date', () => {
    expect(classifyExpiry(null, today).urgency).toBe('no_date');
    expect(classifyExpiry('2026-02-30', today).urgency).toBe('no_date');
  });

  it('uses the user local date, not UTC', () => {
    // 2026-12-18 18:30 UTC is already 2026-12-19 01:30 in Bangkok
    const instant = new Date('2026-12-18T18:30:00Z');
    expect(localDate(instant, 'Asia/Bangkok')).toBe('2026-12-19');
    expect(localDate(instant, 'America/New_York')).toBe('2026-12-18');
  });

  it('date helpers', () => {
    expect(isIsoDate('2026-12-31')).toBe(true);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('18/12/2026')).toBe(false);
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(isValidTimeZone('Asia/Bangkok')).toBe(true);
    expect(isValidTimeZone('Mars/Base')).toBe(false);
  });

  it('sorts nearest expiry first, undated last', () => {
    const list = [
      { name: 'b', expiryDate: '2026-12-25' },
      { name: 'none', expiryDate: null },
      { name: 'a', expiryDate: '2026-12-19' },
      { name: 'c', expiryDate: '2026-12-19' },
    ];
    expect([...list].sort(compareByExpiry).map((x) => x.name)).toEqual(['a', 'c', 'b', 'none']);
    expect(urgencyRank('expired')).toBeLessThan(urgencyRank('fresh'));
  });
});
