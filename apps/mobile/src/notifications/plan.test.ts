import { describe, expect, it } from 'vitest';
import { planReminders, reminderSignature } from './plan';

const item = { id: '1', name: 'Milk', expiryDate: '2026-12-25', status: 'active' as const };
const s = { leadDays: 3, onExpiryDay: true, hour: 9 };

describe('planReminders (F4)', () => {
  it('plans lead-time and day-of reminders at the chosen local hour', () => {
    const r = planReminders(item, s, new Date(2026, 11, 18, 12));
    expect(r.map((x) => [x.kind, x.fireAt.getFullYear(), x.fireAt.getMonth(), x.fireAt.getDate(), x.fireAt.getHours()])).toEqual([
      ['lead', 2026, 11, 22, 9],
      ['day', 2026, 11, 25, 9],
    ]);
    expect(r[0]!.title).toBe('Milk expires in 3 days');
  });
  it('skips reminders whose time has passed', () => {
    expect(planReminders(item, s, new Date(2026, 11, 23, 12)).map((x) => x.kind)).toEqual(['day']);
    expect(planReminders(item, s, new Date(2026, 11, 25, 9, 0, 1))).toEqual([]);
  });
  it('respects settings and status', () => {
    expect(planReminders(item, { ...s, leadDays: 0 }, new Date(2026, 11, 18)).map((x) => x.kind)).toEqual(['day']);
    expect(planReminders(item, { ...s, onExpiryDay: false, leadDays: 1 }, new Date(2026, 11, 18)).map((x) => x.kind)).toEqual(['lead']);
    expect(planReminders({ ...item, status: 'consumed' }, s, new Date(2026, 11, 18))).toEqual([]);
  });
  it('crosses month/year boundaries', () => {
    const r = planReminders({ ...item, expiryDate: '2027-01-02' }, s, new Date(2026, 11, 18));
    expect([r[0]!.fireAt.getFullYear(), r[0]!.fireAt.getMonth(), r[0]!.fireAt.getDate()]).toEqual([2026, 11, 30]);
  });
  it('signature changes when date or settings change', () => {
    expect(reminderSignature(item, s)).not.toBe(reminderSignature({ ...item, expiryDate: '2026-12-26' }, s));
    expect(reminderSignature(item, s)).not.toBe(reminderSignature(item, { ...s, leadDays: 2 }));
  });
});
