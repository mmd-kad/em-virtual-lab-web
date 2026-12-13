/**
 * Field phasors — port of core/em_fields.m.
 *
 * Two APIs over the SAME equations:
 *  - fieldsAt(): exact complex phasors at one point (float64). Used by the
 *    probe, the standing-wave tab and the boundary-condition tests.
 *  - buildFieldCache(): re/im Float32Arrays on the display grid for the
 *    animation. The per-frame loop only does re*cos(phi) - im*sin(phi).
 *
 * IMPORTANT: only kx, kz1, kz2 appear inside exponentials. Under TIR theta_t
 * does not exist. Totals branch on z < 0 vs z >= 0 — NEVER multiply by a 0/1
 * region mask (the transmitted continuation into z < 0 can be Inf; Inf*0=NaN).
 */
import {
  type Cx,
  cx,
  cadd,
  csub,
  cmul,
  cdiv,
  cscale,
  conj,
  cneg,
  cexp,
} from './complex';
import type { ScalarSolve } from './solve';
import type { ViewParams } from './defaults';

export interface FieldVec {
  x: Cx;
  y: Cx;
  z: Cx;
}

export interface FieldsAtPoint {
  Ei: FieldVec;
  Hi: FieldVec;
  Er: FieldVec;
  Hr: FieldVec;
  Et: FieldVec;
  Ht: FieldVec;
  E1: FieldVec;
  H1: FieldVec;
  E2: FieldVec;
  H2: FieldVec;
  E: FieldVec;
  H: FieldVec;
  in1: boolean;
  Sz1: number;
  Sz2: number;
  Sz: number;
}

const ZV: Cx = cx(0, 0);
const fv = (x: Cx, y: Cx, z: Cx): FieldVec => ({ x, y, z });
const addv = (a: FieldVec, b: FieldVec): FieldVec =>
  fv(cadd(a.x, b.x), cadd(a.y, b.y), cadd(a.z, b.z));

/** exp(-j*w) without building the intermediate -j object. */
const expMinusJ = (w: Cx): Cx => cexp(cx(w.im, -w.re));

function szOf(E: FieldVec, H: FieldVec): number {
  // 0.5*Re(Ex*conj(Hy) - Ey*conj(Hx))
  const a = cmul(E.x, conj(H.y));
  const b = cmul(E.y, conj(H.x));
  return 0.5 * (a.re - b.re);
}

/** Exact phasors at one point (metres). E0 = 1 V/m normalization. */
export function fieldsAt(S: ScalarSolve, x: number, z: number): FieldsAtPoint {
  const ci = S.cos_i;
  const si = S.sin_i;
  const eta1 = S.eta1;
  const kx = S.kx;
  const kz1 = S.kz1;
  const G = S.Gamma;
  const ta = S.tau;

  const kxx = cscale(kx, x);
  const fi = expMinusJ(cadd(kxx, cscale(kz1, z)));
  const fr = expMinusJ(csub(kxx, cscale(kz1, z)));
  const ft = S.is_PEC ? ZV : expMinusJ(cadd(kxx, cscale(S.kz2, z)));

  let Ei: FieldVec, Hi: FieldVec, Er: FieldVec, Hr: FieldVec, Et: FieldVec, Ht: FieldVec;
  if (S.pol === 'TE') {
    Ei = fv(ZV, fi, ZV);
    Hi = fv(cdiv(cscale(fi, -ci), eta1), ZV, cdiv(cscale(fi, si), eta1));
    Er = fv(ZV, cmul(G, fr), ZV);
    Hr = fv(cdiv(cmul(G, cscale(fr, ci)), eta1), ZV, cdiv(cmul(G, cscale(fr, si)), eta1));
    if (S.is_PEC) {
      Et = fv(ZV, ZV, ZV);
      Ht = fv(ZV, ZV, ZV);
    } else {
      Et = fv(ZV, cmul(ta, ft), ZV);
      Ht = fv(cnegDiv(cmul(cmul(ta, S.cos_t), ft), S.eta2), ZV, cdiv(cmul(cmul(ta, S.sin_t), ft), S.eta2));
    }
  } else {
    Ei = fv(cscale(fi, ci), ZV, cscale(fi, -si));
    Hi = fv(ZV, cdiv(fi, eta1), ZV);
    Er = fv(cmul(G, cscale(fr, ci)), ZV, cmul(G, cscale(fr, si)));
    Hr = fv(ZV, cdiv(cneg(cmul(G, fr)), eta1), ZV);
    if (S.is_PEC) {
      Et = fv(ZV, ZV, ZV);
      Ht = fv(ZV, ZV, ZV);
    } else {
      Et = fv(cmul(cmul(ta, S.cos_t), ft), ZV, cneg(cmul(cmul(ta, S.sin_t), ft)));
      Ht = fv(ZV, cdiv(cmul(ta, ft), S.eta2), ZV);
    }
  }

  const E1 = addv(Ei, Er);
  const H1 = addv(Hi, Hr);
  const E2 = Et;
  const H2 = Ht;
  const in1 = z < 0;
  const E = in1 ? E1 : E2;
  const H = in1 ? H1 : H2;
  const Sz1 = szOf(E1, H1);
  const Sz2 = szOf(E2, H2);
  return { Ei, Hi, Er, Hr, Et, Ht, E1, H1, E2, H2, E, H, in1, Sz1, Sz2, Sz: in1 ? Sz1 : Sz2 };
}

// helper kept separate for readability: -(a/b)
function cnegDiv(a: Cx, b: Cx): Cx {
  return cneg(cdiv(a, b));
}

/* ------------------------------------------------------------------------ */
/* Typed-array grid cache for the animation renderer                         */
/* ------------------------------------------------------------------------ */

export interface CompArrays {
  re: { x: Float32Array; y: Float32Array; z: Float32Array };
  im: { x: Float32Array; y: Float32Array; z: Float32Array };
}

export interface CompLimits {
  x: number;
  y: number;
  z: number;
  mag: number;
}

export interface FieldCache {
  Nx: number;
  Nz: number;
  /** Column coordinates [m]. */
  xv: Float64Array;
  /** Row coordinates [m], ascending (medium 1 first; display reverses z). */
  zv: Float64Array;
  E: CompArrays;
  H: CompArrays;
  limE: CompLimits;
  limH: CompLimits;
  /** 1 where z >= 0 (medium 2). */
  in2: Uint8Array;
  /** True when an exponential was clamped to avoid overflow (extreme sigma). */
  clamped: boolean;
  S: ScalarSolve;
}

const EXP_CLAMP = 700; // exp(700) ~ 1e304, still finite in float64

function linspace(a: number, b: number, n: number): Float64Array {
  const out = new Float64Array(n);
  if (n === 1) {
    out[0] = a;
    return out;
  }
  const step = (b - a) / (n - 1);
  for (let i = 0; i < n; i++) out[i] = a + step * i;
  out[n - 1] = b;
  return out;
}

function emptyComp(n: number): CompArrays {
  return {
    re: { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n) },
    im: { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n) },
  };
}

/**
 * Build the phasor cache. Separable plane waves: every component is
 * fx(x) * coef(z), so the inner loop is ONE complex multiply per component.
 */
export function buildFieldCache(S: ScalarSolve, view: ViewParams): FieldCache {
  const Nx = view.Nx;
  const Nz = view.Nz;
  const n = Nx * Nz;
  const lam = S.lambda0;
  const wx = view.win_x * lam;
  const wz = view.win_z * lam;
  const xv = linspace(-wx / 2, wx / 2, Nx);
  const zv = linspace(-0.75 * wz, 0.25 * wz, Nz);

  const E = emptyComp(n);
  const H = emptyComp(n);
  const in2 = new Uint8Array(n);
  let clamped = false;

  const inc = view.show_incident ? 1 : 0;
  const ref = view.show_reflected ? 1 : 0;
  const trans = view.show_transmitted ? 1 : 0;
  const all = inc === 1 && ref === 1 && trans === 1;

  const kx = S.kx;
  const kz1 = S.kz1;
  const G = S.Gamma;
  const ta = S.tau;
  const ci = S.cos_i;
  const si = S.sin_i;
  const eta1 = S.eta1;
  const isTE = S.pol === 'TE';

  // per-column factor fx(x) = exp(-j kx x)
  const fxRe = new Float64Array(Nx);
  const fxIm = new Float64Array(Nx);
  for (let i = 0; i < Nx; i++) {
    const x = xv[i]!;
    let er = kx.im * x;
    const ei = -kx.re * x;
    if (er > EXP_CLAMP) {
      er = EXP_CLAMP;
      clamped = true;
    } else if (er < -EXP_CLAMP) {
      er = -EXP_CLAMP;
      clamped = true;
    }
    const m = Math.exp(er);
    fxRe[i] = m * Math.cos(ei);
    fxIm[i] = m * Math.sin(ei);
  }

  // per-row coefficients for each displayed component (complex)
  const coef: Record<'Ex' | 'Ey' | 'Ez' | 'Hx' | 'Hy' | 'Hz', { re: Float64Array; im: Float64Array }> = {
    Ex: { re: new Float64Array(Nz), im: new Float64Array(Nz) },
    Ey: { re: new Float64Array(Nz), im: new Float64Array(Nz) },
    Ez: { re: new Float64Array(Nz), im: new Float64Array(Nz) },
    Hx: { re: new Float64Array(Nz), im: new Float64Array(Nz) },
    Hy: { re: new Float64Array(Nz), im: new Float64Array(Nz) },
    Hz: { re: new Float64Array(Nz), im: new Float64Array(Nz) },
  };

  const expRow = (re: number, im: number): { re: number; im: number } => {
    let r = re;
    if (r > EXP_CLAMP) {
      r = EXP_CLAMP;
      clamped = true;
    } else if (r < -EXP_CLAMP) {
      r = -EXP_CLAMP;
      clamped = true;
    }
    const m = Math.exp(r);
    return { re: m * Math.cos(im), im: m * Math.sin(im) };
  };

  // complex helpers on raw pairs (no allocations in the pixel loop below)
  const eta1inv = cdiv(cx(1), eta1);
  const eta2inv = S.is_PEC ? cx(0) : cdiv(cx(1), S.eta2);
  const taCtEta2 = S.is_PEC ? cx(0) : cmul(cmul(ta, S.cos_t), eta2inv);
  const taStEta2 = S.is_PEC ? cx(0) : cmul(cmul(ta, S.sin_t), eta2inv);
  const taEta2 = S.is_PEC ? cx(0) : cmul(ta, eta2inv);
  const taCt = S.is_PEC ? cx(0) : cmul(ta, S.cos_t);
  const taSt = S.is_PEC ? cx(0) : cmul(ta, S.sin_t);

  for (let j = 0; j < Nz; j++) {
    const z = zv[j]!;
    if (z < 0) {
      // fi_z = exp(-j kz1 z), fr_z = exp(+j kz1 z)
      const fi = expRow(kz1.im * z, -kz1.re * z);
      const fr = expRow(-kz1.im * z, kz1.re * z);
      // U = inc*fi + ref*G*fr ; V = -inc*fi + ref*G*fr
      const gfrRe = G.re * fr.re - G.im * fr.im;
      const gfrIm = G.re * fr.im + G.im * fr.re;
      const uRe = inc * fi.re + ref * gfrRe;
      const uIm = inc * fi.im + ref * gfrIm;
      const vRe = -inc * fi.re + ref * gfrRe;
      const vIm = -inc * fi.im + ref * gfrIm;
      if (isTE) {
        coef.Ey.re[j] = uRe;
        coef.Ey.im[j] = uIm;
        // Hx = ci*V/eta1 ; Hz = si*U/eta1
        const hxRe = ci * (vRe * eta1inv.re - vIm * eta1inv.im);
        const hxIm = ci * (vRe * eta1inv.im + vIm * eta1inv.re);
        coef.Hx.re[j] = hxRe;
        coef.Hx.im[j] = hxIm;
        coef.Hz.re[j] = si * (uRe * eta1inv.re - uIm * eta1inv.im);
        coef.Hz.im[j] = si * (uRe * eta1inv.im + uIm * eta1inv.re);
      } else {
        coef.Ex.re[j] = ci * uRe;
        coef.Ex.im[j] = ci * uIm;
        coef.Ez.re[j] = si * vRe;
        coef.Ez.im[j] = si * vIm;
        // Hy = -V/eta1
        coef.Hy.re[j] = -(vRe * eta1inv.re - vIm * eta1inv.im);
        coef.Hy.im[j] = -(vRe * eta1inv.im + vIm * eta1inv.re);
      }
    } else {
      in2.fill(1, j * Nx, (j + 1) * Nx);
      if (S.is_PEC || trans === 0) continue; // zero coefficients
      // ft_z = exp(-j kz2 z)
      const ft = expRow(S.kz2.im * z, -S.kz2.re * z);
      const t = trans;
      if (isTE) {
        coef.Ey.re[j] = t * (ta.re * ft.re - ta.im * ft.im);
        coef.Ey.im[j] = t * (ta.re * ft.im + ta.im * ft.re);
        coef.Hx.re[j] = -t * (taCtEta2.re * ft.re - taCtEta2.im * ft.im);
        coef.Hx.im[j] = -t * (taCtEta2.re * ft.im + taCtEta2.im * ft.re);
        coef.Hz.re[j] = t * (taStEta2.re * ft.re - taStEta2.im * ft.im);
        coef.Hz.im[j] = t * (taStEta2.re * ft.im + taStEta2.im * ft.re);
      } else {
        coef.Ex.re[j] = t * (taCt.re * ft.re - taCt.im * ft.im);
        coef.Ex.im[j] = t * (taCt.re * ft.im + taCt.im * ft.re);
        coef.Ez.re[j] = -t * (taSt.re * ft.re - taSt.im * ft.im);
        coef.Ez.im[j] = -t * (taSt.re * ft.im + taSt.im * ft.re);
        coef.Hy.re[j] = t * (taEta2.re * ft.re - taEta2.im * ft.im);
        coef.Hy.im[j] = t * (taEta2.re * ft.im + taEta2.im * ft.re);
      }
    }
  }

  // pixel loop: one complex multiply per non-zero component
  const fill = (dst: CompArrays, key: 'x' | 'y' | 'z', c: { re: Float64Array; im: Float64Array }) => {
    const dr = dst.re[key];
    const di = dst.im[key];
    for (let j = 0; j < Nz; j++) {
      const cr = c.re[j]!;
      const cim = c.im[j]!;
      if (cr === 0 && cim === 0) continue; // stays zero
      const base = j * Nx;
      for (let i = 0; i < Nx; i++) {
        const fr = fxRe[i]!;
        const fi = fxIm[i]!;
        dr[base + i] = fr * cr - fi * cim;
        di[base + i] = fr * cim + fi * cr;
      }
    }
  };
  if (isTE) {
    fill(E, 'y', coef.Ey);
    fill(H, 'x', coef.Hx);
    fill(H, 'z', coef.Hz);
  } else {
    fill(E, 'x', coef.Ex);
    fill(E, 'z', coef.Ez);
    fill(H, 'y', coef.Hy);
  }
  // `all` is implicit: with every toggle on, U/V reduce to the total field.
  void all;

  const limits = (cc: CompArrays): CompLimits => {
    const maxOf = (re: Float32Array, im: Float32Array): number => {
      let m = 0;
      for (let i = 0; i < n; i++) {
        const v = Math.hypot(re[i]!, im[i]!);
        if (v > m) m = v;
      }
      return m;
    };
    const lim: CompLimits = {
      x: maxOf(cc.re.x, cc.im.x),
      y: maxOf(cc.re.y, cc.im.y),
      z: maxOf(cc.re.z, cc.im.z),
      mag: 0,
    };
    lim.mag = Math.max(Math.sqrt(lim.x ** 2 + lim.y ** 2 + lim.z ** 2), 1e-30);
    for (const k of ['x', 'y', 'z', 'mag'] as const) {
      if (!Number.isFinite(lim[k]) || lim[k] <= 0) lim[k] = 1;
    }
    return lim;
  };

  return { Nx, Nz, xv, zv, E, H, limE: limits(E), limH: limits(H), in2, clamped, S };
}