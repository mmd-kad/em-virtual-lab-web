/**
 * Standing-wave quantities along z at x = 0 — port of core/em_standing_wave.m.
 */
import { type Cx, cx, cadd, cmul, cdiv, cabs, carg, cscale, cexp } from './complex';
import type { ScalarSolve } from './solve';

export interface StandingWave {
  z: number[];
  Eenv: number[];
  Henv: number[];
  GE: Cx;
  GH: Cx;
  nodes: { E: number[]; H: number[] };
  antinodes: { E: number[]; H: number[] };
  nodes_num: { E: number[]; H: number[] };
  antinodes_num: { E: number[]; H: number[] };
  nodes_analytic: boolean;
  swr: number;
  Js: number;
  rho_s: number;
  z2: number[];
  Eenv2: number[];
  Henv2: number[];
  alpha: number;
  delta: number;
  lambda1: number;
  cos_i: number;
  kz1: Cx;
}

/** Interior local minima/maxima of y(z); ties and flat regions skipped. */
export function localExtrema(y: number[], z: number[]): { min: number[]; max: number[] } {
  const mn: number[] = [];
  const mx: number[] = [];
  if (y.length < 3) return { min: mn, max: mx };
  let ymax = 0;
  for (const v of y) ymax = Math.max(ymax, Math.abs(v));
  const noise = 1e-14 * Math.max(1, ymax);
  const s: number[] = [];
  for (let i = 0; i < y.length - 1; i++) {
    const d = y[i + 1]! - y[i]!;
    s.push(Math.abs(d) < noise ? 0 : Math.sign(d));
  }
  for (let i = 0; i < s.length - 1; i++) {
    if (s[i]! < 0 && s[i + 1]! > 0) mn.push(z[i + 1]!);
    if (s[i]! > 0 && s[i + 1]! < 0) mx.push(z[i + 1]!);
  }
  return { min: mn, max: mx };
}

export function standingWave(S: ScalarSolve, zInput: number[]): StandingWave {
  const z = zInput.slice();
  const ci = S.cos_i;
  const kz1 = S.kz1;
  const G = S.Gamma;

  // envelopes in medium 1: |1 + G exp(2j kz1 z)| and |1 - G exp(2j kz1 z)|
  const eE: number[] = new Array(z.length);
  const eH: number[] = new Array(z.length);
  for (let i = 0; i < z.length; i++) {
    const zf = cexp(cx(-2 * kz1.im * z[i]!, 2 * kz1.re * z[i]!)); // exp(2j kz1 z)
    const gzf = cmul(G, zf);
    eE[i] = cabs(cadd(cx(1), gzf));
    eH[i] = cabs(cadd(cx(1), cscale(gzf, -1)));
  }
  let cE: Cx, cH: Cx;
  if (S.pol === 'TE') {
    cE = cx(1);
    cH = cdiv(cx(ci), S.eta1);
  } else {
    cE = cx(ci);
    cH = cdiv(cx(1), S.eta1);
  }
  const Eenv = eE.map((v) => cabs(cE) * v);
  const Henv = eH.map((v) => cabs(cH) * v);

  // medium 2 (transmitted) envelope
  const z2 = z.filter((v) => v > 0);
  let Eenv2: number[];
  let Henv2: number[];
  let a: number;
  if (S.is_PEC) {
    Eenv2 = z2.map(() => 0);
    Henv2 = z2.map(() => 0);
    a = 0;
  } else {
    a = Number.isFinite(S.alpha) ? S.alpha : 0;
    const dec = z2.map((v) => Math.exp(-a * v));
    if (S.pol === 'TE') {
      const eAmp = cabs(S.tau);
      const hAmp = cabs(cdiv(cmul(S.tau, S.cos_t), S.eta2));
      Eenv2 = dec.map((d) => eAmp * d);
      Henv2 = dec.map((d) => hAmp * d);
    } else {
      const eAmp = cabs(cmul(S.tau, S.cos_t));
      const hAmp = cabs(cdiv(S.tau, S.eta2));
      Eenv2 = dec.map((d) => eAmp * d);
      Henv2 = dec.map((d) => hAmp * d);
    }
  }

  // analytic node/antinode positions (only for a real kz1, i.e. lossless medium 1)
  const nodesE: number[] = [];
  const antisE: number[] = [];
  let nodesAnalytic = false;
  if (!(Math.abs(kz1.im) > 1e-12 * Math.max(1, cabs(kz1)))) {
    nodesAnalytic = true;
    const phiE = carg(G);
    let zmin = Math.min(...z);
    if (!Number.isFinite(zmin)) zmin = -10 * S.lambda1;
    const nMax = Math.ceil((2 * Math.abs(kz1.re) * Math.abs(zmin)) / Math.PI) + 3;
    const tol = 1e-9 * Math.max(1, Math.abs(zmin));
    for (let m = 0; m >= -nMax; m--) {
      const zn = ((2 * m + 1) * Math.PI - phiE) / (2 * kz1.re);
      const za = (2 * m * Math.PI - phiE) / (2 * kz1.re);
      if (zn <= tol && zn >= zmin - tol) nodesE.push(zn);
      if (za <= tol && za >= zmin - tol) antisE.push(za);
    }
    nodesE.sort((p, q) => p - q);
    antisE.sort((p, q) => p - q);
  }

  const exE = localExtrema(eE, z);
  const exH = localExtrema(eH, z);

  // SWR
  const ag = cabs(G);
  let swr: number;
  if (!S.lossless1) swr = NaN;
  else if (ag >= 1) swr = Infinity;
  else swr = (1 + ag) / (1 - ag);

  // PEC surface current and charge
  let Js = 0;
  let rho_s = 0;
  if (S.is_PEC) {
    const Hi0 = cabs(cdiv(cx(1), S.eta1));
    if (S.pol === 'TE') {
      Js = 2 * Hi0 * ci;
      rho_s = NaN;
    } else {
      Js = 2 * Hi0;
      rho_s = 2 * S.P.const.eps0 * S.eps1 * S.sin_i;
    }
  }

  return {
    z,
    Eenv,
    Henv,
    GE: G,
    GH: cscale(G, -1),
    nodes: { E: nodesE, H: antisE.slice() },
    antinodes: { E: antisE, H: nodesE.slice() },
    nodes_num: { E: exE.min, H: exH.min },
    antinodes_num: { E: exE.max, H: exH.max },
    nodes_analytic: nodesAnalytic,
    swr,
    Js,
    rho_s,
    z2,
    Eenv2,
    Henv2,
    alpha: a,
    delta: S.delta,
    lambda1: S.lambda1,
    cos_i: ci,
    kz1,
  };
}