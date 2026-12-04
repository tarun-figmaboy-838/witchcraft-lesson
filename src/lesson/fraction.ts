/**
 * Exact fraction arithmetic for the lesson: integers only (no floats), denominators always
 * positive, value comparison by cross-multiplication, lowest terms through the gcd. Floats are
 * used only to draw liquid levels. Pure, so every answer check can be unit-tested.
 */

export interface Frac {
  readonly n: number;
  readonly d: number;
}

export const frac = (n: number, d: number): Frac => ({ n, d });

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) [x, y] = [y, x % y];
  return x;
}

/** True when the fraction is well formed: integer parts and a positive denominator. */
export function isValid(f: Frac): boolean {
  return Number.isInteger(f.n) && Number.isInteger(f.d) && f.d > 0 && f.n >= 0;
}

/** Same amount (cross-multiplication; never divides). */
export function sameValue(a: Frac, b: Frac): boolean {
  return a.n * b.d === b.n * a.d;
}

/** Same written form: numerator and denominator both match. */
export function sameForm(a: Frac, b: Frac): boolean {
  return a.n === b.n && a.d === b.d;
}

/** Lowest terms: numerator and denominator share no factor other than 1 (0/d counts when d = 1). */
export function isLowest(f: Frac): boolean {
  return gcd(f.n, f.d) === 1;
}

export function simplify(f: Frac): Frac {
  const g = gcd(f.n, f.d) || 1;
  return { n: f.n / g, d: f.d / g };
}

/** Every positive whole number that divides n exactly, smallest first. */
export function factors(n: number): number[] {
  const out: number[] = [];
  for (let k = 1; k <= n; k += 1) if (n % k === 0) out.push(k);
  return out;
}

export function commonFactors(a: number, b: number): number[] {
  const fb = new Set(factors(b));
  return factors(a).filter((k) => fb.has(k));
}

/** Highest common factor (the gcd), found the way the lesson teaches it: the largest shared factor. */
export function hcf(a: number, b: number): number {
  const shared = commonFactors(a, b);
  return shared[shared.length - 1] ?? 1;
}

export function add(a: Frac, b: Frac): Frac {
  if (a.d !== b.d) throw new Error('The lesson only adds like fractions.');
  return { n: a.n + b.n, d: a.d };
}

export function subtract(a: Frac, b: Frac): Frac {
  if (a.d !== b.d) throw new Error('The lesson only subtracts like fractions.');
  if (b.n > a.n) throw new Error('The lesson never makes negative fractions.');
  return { n: a.n - b.n, d: a.d };
}

/**
 * The same amount written with `d` equal parts (2/8 → twelfths = 3/12), or null when that is not a
 * whole number of parts.
 */
export function rewriteIn(f: Frac, d: number): Frac | null {
  const n = (f.n * d) / f.d;
  return Number.isInteger(n) ? { n, d } : null;
}

export const formatFrac = (f: Frac) => `${f.n}/${f.d}`;

/**
 * A typed answer: digits only. Empty boxes stay null (incomplete), so the check can give neutral
 * guidance instead of counting a miss.
 */
export function parseEntry(n: string, d: string): { readonly n: number | null; readonly d: number | null } {
  const num = (s: string) => (/^\d{1,3}$/.test(s.trim()) ? Number(s.trim()) : null);
  return { n: num(n), d: num(d) };
}
