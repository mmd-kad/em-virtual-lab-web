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
      return `${Number(m.toPrecision(digits))}${suffix ? ' ' + suffix : ' '}${unit}`.replace(/\s+/g, ' ').trim();
    }
  }
  const last = SUP[SUP.length - 1]!;
  return `${Number((v / last[0]).toPrecision(digits))} ${last[1]}${unit}`;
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