/**
 * Tiny immutable complex arithmetic for the physics core.
 * Port of the complex-number behaviour of MATLAB as used by em_solve.m:
 * principal square root with Re >= 0, negative real arguments map to
 * +j*sqrt(|x|) (MATLAB's "+0i" trick).
 *
 * Hot loops (field cache) use separate re/im Float32Arrays instead of these
 * objects; this module is for the closed-form solve, probes and tests.
 */

export interface Cx {
  readonly re: number;
  readonly im: number;
}

export const cx = (re: number, im = 0): Cx => ({ re, im });
export const ZERO: Cx = { re: 0, im: 0 };
export const ONE: Cx = { re: 1, im: 0 };
export const J: Cx = { re: 0, im: 1 };

export const cadd = (a: Cx, b: Cx): Cx => ({ re: a.re + b.re, im: a.im + b.im });
export const csub = (a: Cx, b: Cx): Cx => ({ re: a.re - b.re, im: a.im - b.im });
export const cmul = (a: Cx, b: Cx): Cx => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
export const cscale = (a: Cx, s: number): Cx => ({ re: a.re * s, im: a.im * s });
export const conj = (a: Cx): Cx => ({ re: a.re, im: -a.im });
export const cabs = (a: Cx): number => Math.hypot(a.re, a.im);
export const carg = (a: Cx): number => Math.atan2(a.im, a.re);
export const cneg = (a: Cx): Cx => ({ re: -a.re, im: -a.im });

/** Division with Smith's scaling to avoid intermediate overflow. */
export function cdiv(a: Cx, b: Cx): Cx {
  if (Math.abs(b.re) >= Math.abs(b.im)) {
    const r = b.im / b.re;
    const d = b.re + b.im * r;
    return { re: (a.re + a.im * r) / d, im: (a.im - a.re * r) / d };
  }
  const r = b.re / b.im;
  const d = b.re * r + b.im;
  return { re: (a.re * r + a.im) / d, im: (a.im * r - a.re) / d };
}

/** exp(a) = exp(re) * (cos(im) + j sin(im)). */
export function cexp(a: Cx): Cx {
  const m = Math.exp(a.re);
  return { re: m * Math.cos(a.im), im: m * Math.sin(a.im) };
}

/**
 * Principal square root: Re >= 0; a negative real argument returns
 * +j*sqrt(|x|). Signed-zero imaginary parts are treated as +0, matching the
 * MATLAB `sqrt(x + 0i)` convention used in snell_cos.
 */
export function csqrt(z: Cx): Cx {
  if (z.re === 0 && z.im === 0) return { re: 0, im: 0 };
  const r = Math.hypot(z.re, z.im);
  const re = Math.sqrt((r + z.re) / 2);
  const imMag = Math.sqrt((r - z.re) / 2);
  const im = z.im < 0 ? -imMag : imMag;
  return { re, im };
}

/** MATLAB `principal`: flip the sign if Re < 0 (safety net; csqrt already Re>=0). */
export function principal(z: Cx): Cx {
  return z.re < 0 ? cneg(z) : z;
}

/** exp(j*theta) with theta in radians. */
export const cpolar = (theta: number): Cx => ({ re: Math.cos(theta), im: Math.sin(theta) });

export const cis_nan = (a: Cx): boolean => Number.isNaN(a.re) || Number.isNaN(a.im);
export const cis_finite = (a: Cx): boolean => Number.isFinite(a.re) && Number.isFinite(a.im);

/** Format like MATLAB fmtnum: "a +bi", never prints NaN (callers guard). */
export function cfmt(a: Cx, digits = 6): string {
  if (cis_nan(a)) return 'undefined';
  if (!cis_finite(a)) return `${a.re}`;
  if (a.im === 0) return a.re.toPrecision(digits);
  const sign = a.im >= 0 ? '+' : '-';
  return `${a.re.toPrecision(digits)} ${sign} ${Math.abs(a.im).toPrecision(digits)}i`;
}