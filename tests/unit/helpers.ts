import { expect } from 'vitest';

/** Absolute-tolerance comparison; NaN==NaN and Inf==Inf count as equal (MATLAB chkEq). */
export function expectClose(actual: number, expected: number, tol: number, what = ''): void {
  const bothNaN = Number.isNaN(actual) && Number.isNaN(expected);
  const eq = actual === expected || bothNaN;
  if (!eq) {
    const d = Math.abs(actual - expected);
    expect(Number.isNaN(d), `${what}: NaN mismatch (got ${actual}, want ${expected})`).toBe(false);
    expect(d, `${what}: |diff| = ${d} > tol ${tol} (got ${actual}, want ${expected})`).toBeLessThanOrEqual(tol);
  }
}

export function expectCloseArr(actual: number[], expected: number[] | number, tol: number, what = ''): void {
  const exp = Array.isArray(expected) ? expected : actual.map(() => expected);
  expect(actual.length, `${what}: length`).toBe(exp.length);
  for (let i = 0; i < actual.length; i++) {
    expectClose(actual[i]!, exp[i]!, tol, `${what}[${i}]`);
  }
}

/** Deterministic PRNG (mulberry32) for seeded fuzz cases. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const linspace = (a: number, b: number, n: number): number[] => {
  const out: number[] = [];
  const step = (b - a) / (n - 1);
  for (let i = 0; i < n; i++) out.push(a + step * i);
  out[n - 1] = b;
  return out;
};