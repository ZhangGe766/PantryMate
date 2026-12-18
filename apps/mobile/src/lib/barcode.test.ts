import { describe, expect, it } from 'vitest';
import { isValidGtin, ScanConfirmer } from './barcode';

describe('isValidGtin', () => {
  it('accepts real EAN-13 codes and the UPC-A misread seen on the phone', () => {
    expect(isValidGtin('8858223030586')).toBe(true);
    expect(isValidGtin('3017620422003')).toBe(true);
    expect(isValidGtin('818003030586')).toBe(true); // valid by chance: the check digit alone cannot catch it
  });
  it('rejects a wrong check digit or length', () => {
    expect(isValidGtin('8858223030587')).toBe(false);
    expect(isValidGtin('12345')).toBe(false);
  });
});

describe('ScanConfirmer', () => {
  it('does not accept a single-frame read (the 2026-12-18 misread)', () => {
    const c = new ScanConfirmer();
    expect(c.push('818003030586', 0)).toBeNull();
    expect(c.push('8858223030586', 100)).toBeNull();
    expect(c.push('8858223030586', 200)).toBe('8858223030586');
  });
  it('forgets reads outside the window', () => {
    const c = new ScanConfirmer(2, 1500);
    expect(c.push('8858223030586', 0)).toBeNull();
    expect(c.push('8858223030586', 2000)).toBeNull();
    expect(c.push('8858223030586', 2500)).toBe('8858223030586');
  });
  it('ignores codes with a bad check digit and strips non-digits', () => {
    const c = new ScanConfirmer();
    expect(c.push('8858223030587', 0)).toBeNull();
    expect(c.push('8858223030587', 10)).toBeNull();
    expect(c.push(' 8858223030586', 20)).toBeNull();
    expect(c.push('8858223030586\n', 30)).toBe('8858223030586');
  });
  it('reset clears earlier reads', () => {
    const c = new ScanConfirmer();
    c.push('8858223030586', 0);
    c.reset();
    expect(c.push('8858223030586', 10)).toBeNull();
  });
});
