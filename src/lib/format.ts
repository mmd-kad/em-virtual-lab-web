/**
 * Number formatting for the panels. The MATLAB app prints with %.6g / %.6f /
 * %.4f and fmtnum(); these helpers reproduce that style so the Results tab reads
 * like the original while staying locale-independent (the UI is English only,
 * per the project rules in IDEA.md section 8).
 */

const SUP: Array<[number, string]> = [
  [1e9, 'G'],
  [1e6, 'M'],
  [1e3, 'k'],
  [1, ''],
  [1e-3, 'm'],
  [1e-6, 'µ'],
  [1e-9, 'n'],
];

/** MATLAB %.6g: 6 significant digits, trailing zeros stripped, exponent kept. */
export function g6(v: number): string {
  if (Number.isNaN(v)) return 'NaN';
  if (!Number.isFinite(v)) return v > 0 ? 'Inf' : '-Inf';
  if (v === 0) return '0';
  const s = v.toPrecision(6);
  if (s.includes('e')) {
    const [m, e] = s.split('e') as [string, string];
    const mant = m.includes('.') ? m.replace(/\.?0+$/, '') : m;
    return `${mant}e${e.replace('+', '')}`;
  }
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
}

/** Fixed digits (MATLAB %.Nf). */
export function fixed(v: number, digits = 6): string {
  if (Number.isNaN(v)) return 'NaN';
  if (!Number.isFinite(v)) return v > 0 ? 'Inf' : '-Inf';
  return v.toFixed(digits);
}

/** Signed fixed, e.g. for Gamma components: "+0.303300 - 0.000000i". */
export function fixedSigned(v: number, digits = 6): string {
  if (Number.isNaN(v)) return 'NaN';
  if (!Number.isFinite(v)) return v > 0 ? 'Inf' : '-Inf';
  return `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(digits)}`;
}

/** Complex number in MATLAB fmtnum style, never printing NaN to a panel. */
export function cxTxt(re: number, im: number, digits = 6): string {
  if (Number.isNaN(re) || Number.isNaN(im)) return 'undefined';
  if (!Number.isFinite(re) || !Number.isFinite(im)) return Number.isFinite(re) ? `${fixed(re, digits)}` : 'Inf';
  if (Math.abs(im) < 1e-18) return fixed(re, digits);
  return `${fixed(re, digits)} ${im >= 0 ? '+' : '-'} ${fixed(Math.abs(im), digits)}i`;
}

/** Engineering notation with an SI suffix and a unit, e.g. "0.333 m", "1.2 MHz". */
export function eng(v: number, unit: string, digits = 4): string {
  if (Number.isNaN(v)) return `undefined${unit ? ' ' + unit : ''}`;
  if (!Number.isFinite(v)) return `${v > 0 ? '∞' : '-∞'}${unit ? ' ' + unit : ''}`;
  const a = Math.abs(v);
  if (a === 0) return `0${unit ? ' ' + unit : ''}`;
  for (const [scale, suffix] of SUP) {
    if (a >= scale) {
      const m = v / scale;
      return `${Number(m.toPrecision(digits))}${THIN}${suffix}${unit}`.trim();
    }
  }
  const last = SUP[SUP.length - 1]!;
  return `${Number((v / last[0]).toPrecision(digits))}${THIN}${last[1]}${unit}`;
}

/** "undefined" instead of NaN for angles that do not exist (MATLAB numTxt). */
export function degTxt(v: number, digits = 4): string {
  if (Number.isNaN(v)) return 'undefined';
  if (!Number.isFinite(v)) return v > 0 ? 'Inf' : '-Inf';
  return `${v.toFixed(digits)}°`;
}

/** Phase in degrees, "undefined (amplitude = 0)" when the coefficient vanishes. */
export function phaseTxt(v: number, digits = 4): string {
  if (Number.isNaN(v)) return 'undefined (amplitude = 0)';
  return `${v.toFixed(digits)}°`;
}

/** Per-cent with one decimal, used by the power read-outs. */
export function pct(v: number): string {
  if (Number.isNaN(v)) return 'undefined';
  return `${(100 * v).toFixed(2)}%`;
}

/* ------------------------------------------------------------------ display */

/** True minus sign for display numbers (the report stays ASCII). */
export const minus = (s: string): string => s.replace(/^-/, '\u2212').replace(/e-/, 'e\u2212');

/** Thin space between a number and its unit (§5.1: narrow space, unit upright). */
export const THIN = '\u2009';

/** Group thousands: 12345 -> 12\u2009,345 is wrong for physics, use a comma. */
function group(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Max n significant digits, trailing zeros stripped, display minus sign.
 *  Very large/small magnitudes switch to markup scientific notation (x10^n),
 *  which <Rich> and the canvas renderer both typeset as a real superscript. */
export function sig(v: number, n = 4): string {
  if (Number.isNaN(v)) return 'undefined';
  if (!Number.isFinite(v)) return v > 0 ? '\u221e' : '\u2212\u221e';
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e5 || a < 1e-3) {
    const [m, e] = v.toExponential(n - 1).split('e');
    const mant = String(Number(m));
    const exp = Number(e);
    return `${minus(mant)}\u00d710^{${exp}}`;
  }
  const s = v.toPrecision(n);
  const t2 = s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  const [ip, fp] = minus(t2).split('.');
  return fp ? `${group(ip!)}\u2009.${fp}`.replace('\u2009.', '.') : group(ip!);
}

/** Readable frequency: 1.00 GHz instead of 1e9 Hz (Phase 0, item 6). */
export function freq(v: number): string {
  if (!Number.isFinite(v)) return 'undefined';
  const units: Array<[number, string]> = [
    [1e12, 'THz'],
    [1e9, 'GHz'],
    [1e6, 'MHz'],
    [1e3, 'kHz'],
  ];
  for (const [scale, unit] of units) {
    // Keep the significant digits: 1.00 GHz, 1.50 GHz, 10.0 GHz (plan Phase 0 §3.6).
    if (Math.abs(v) >= scale) return `${(v / scale).toPrecision(3)}${THIN}${unit}`;
  }
  return `${v.toPrecision(3)}${THIN}Hz`;
}

/** Compact scientific label for canvas scales: 3.19e-3 (no clipping, item 3). */
export function sci(v: number): string {
  if (!Number.isFinite(v)) return v > 0 ? '\u221e' : '\u2212\u221e';
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e-3 && a < 1e4) return minus(String(Number(v.toPrecision(3))));
  const [m, e] = v.toExponential(2).split('e');
  return `${minus(m!)}e${minus(e!)}`;
}

/** Length in metres with the engineering suffix, used next to frequencies. */
export function length(v: number): string {
  return eng(v, 'm', 4);
}
