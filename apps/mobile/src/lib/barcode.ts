/** GS1 check digit validation for EAN-8, UPC-A (12), EAN-13 and GTIN-14 (same rule as the API). */
export function isValidGtin(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/**
 * Guards against single-frame misreads (ADR-031). On a real phone a skewed EAN-13 was once decoded
 * as a different, check-digit-valid 12-digit UPC-A, so one frame is not enough evidence.
 * A code is accepted only after it is decoded `needed` times within `windowMs`;
 * codes that fail the GS1 check digit are ignored.
 */
export class ScanConfirmer {
  private seen = new Map<string, number[]>();

  constructor(private needed = 2, private windowMs = 1500) {}

  /** Feed one decode; returns the confirmed code, or null while still waiting. */
  push(raw: string, now: number): string | null {
    const code = raw.replace(/\D/g, '');
    if (!isValidGtin(code)) return null;
    const times = (this.seen.get(code) ?? []).filter((t) => now - t <= this.windowMs);
    times.push(now);
    this.seen.set(code, times);
    return times.length >= this.needed ? code : null;
  }

  reset() {
    this.seen.clear();
  }
}
