/**
 * Plane-wave reflection/transmission at a planar interface — faithful port of
 * core/em_solve.m (MATLAB repo mmd-kad/em-virtual-lab is the tie-breaker).
 *
 * Geometry: interface at z = 0, medium 1 at z < 0, medium 2 at z > 0,
 * plane of incidence = x-z. Time dependence exp(+j*omega*t) => phasors vary
 * as exp(-j*k.r). Incident amplitude E0 = 1 V/m. Degrees at the API boundary,
 * radians inside. Sign convention Cheng/Hayt/Ulaby: Gamma_TE = Gamma_TM at
 * normal incidence (do NOT "fix" the TM sign to match other textbooks).
 */
import {
  type Cx,
  cx,
  cadd,
  csub,
  cmul,
  cdiv,
  cscale,
  cabs,
  carg,
  conj,
  cneg,
  csqrt,
  principal,
} from './complex';
import { defaults, type Params, type Pol, type Mode } from './defaults';

export type Regime = 'normal' | 'oblique' | 'TIR' | 'lossy' | 'PEC';
export type BrewsterSrc = 'analytic' | 'numeric' | 'none';

/** Vector solve result: one entry per incidence angle (MATLAB row vectors). */
export interface Solve {
  pol: Pol;
  mode: Mode;
  is_PEC: boolean;
  P: Params;

  // media (angle-independent)
  n1: Cx;
  n2: Cx;
  eta1: Cx;
  eta2: Cx;
  k0: number;
  k1: Cx;
  k2: Cx;
  lambda0: number;
  lambda1: number;
  lambda2: number;
  omega: number;
  eps1c: Cx;
  eps2c: Cx;
  mu1c: number;
  mu2c: number;
  eps1: number;
  eps2: number;
  mu1: number;
  mu2: number;
  sigma1: number;
  sigma2: number;
  att1: number;
  att2: number;
  skin1: number;
  skin2: number;
  tan_delta1: number;
  tan_delta2: number;
  lossless1: boolean;
  lossless2: boolean;
  is_magnetic: boolean;

  // geometry (per angle)
  theta_i_deg: number[];
  theta_r_deg: number[];
  theta_t_deg: number[];
  theta_i_rad: number[];
  sin_i: number[];
  cos_i: number[];
  sin_t: Cx[];
  cos_t: Cx[];
  kx: Cx[];
  kz1: Cx[];
  kz2: Cx[];

  // coefficients
  Gamma: Cx[];
  tau: Cx[];
  absGamma: number[];
  phaseGamma_deg: number[];
  abstau: number[];
  phasetau_deg: number[];
  R: number[];
  T: number[];
  RplusT: number[];
  Aabs: number[];

  // special angles
  theta_B_deg: number;
  theta_B_src: BrewsterSrc;
  theta_c_deg: number;
  is_TIR: boolean[];
  alpha: number[];
  delta: number[];
  vx: number[];

  regime: Regime[];
}

/** Scalar view of a solve (single incidence angle) for fields/standing wave/UI. */
export interface ScalarSolve extends Omit<Solve, keyof VectorFields | 'theta_i_deg' | 'theta_r_deg' | 'theta_t_deg' | 'theta_i_rad' | 'sin_i' | 'cos_i' | 'sin_t' | 'cos_t' | 'kx' | 'kz1' | 'kz2' | 'Gamma' | 'tau' | 'absGamma' | 'phaseGamma_deg' | 'abstau' | 'phasetau_deg' | 'R' | 'T' | 'RplusT' | 'Aabs' | 'is_TIR' | 'alpha' | 'delta' | 'vx' | 'regime'> {
  theta_i_deg: number;
  theta_r_deg: number;
  theta_t_deg: number;
  theta_i_rad: number;
  sin_i: number;
  cos_i: number;
  sin_t: Cx;
  cos_t: Cx;
  kx: Cx;
  kz1: Cx;
  kz2: Cx;
  Gamma: Cx;
  tau: Cx;
  absGamma: number;
  phaseGamma_deg: number;
  abstau: number;
  phasetau_deg: number;
  R: number;
  T: number;
  RplusT: number;
  Aabs: number;
  is_TIR: boolean;
  alpha: number;
  delta: number;
  vx: number;
  regime: Regime;
}

type VectorFields = { [K in keyof Solve as Solve[K] extends unknown[] ? K : never]: Solve[K] };

const DEG = 180 / Math.PI;
const RAD = Math.PI / 180;

interface MatPar {
  eps_c: Cx;
  mu_c: number;
  n: Cx;
  eta: Cx;
  k: Cx;
  lambda: number;
  att: number;
}

/** Port of matpar: complex permittivity, index, impedance, wavenumber. */
function matpar(epsr: number, mur: number, sigma: number, omega: number, k0: number, eta0: number, eps0: number): MatPar {
  const eps_c = cx(epsr, -sigma / (omega * eps0));
  const mu_c = mur; // magnetic loss is not modelled
  const n = principal(csqrt(cmul(eps_c, cx(mu_c))));
  const eta = principal(cscale(csqrt(cdiv(cx(mu_c), eps_c)), eta0));
  const k = cscale(n, k0);
  const lambda = (2 * Math.PI) / k.re;
  const att = -k.im;
  return { eps_c, mu_c, n, eta, k, lambda, att };
}

/** Port of snell_cos EXACTLY: branch that propagates towards +z and decays towards +z. */
export function snellCos(n1: Cx, n2: Cx, si: number, k2: Cx): { cos_t: Cx; kz2: Cx } {
  const sin_t = cscale(cdiv(n1, n2), si);
  // +0i trick: force the principal branch onto the +j side of the cut
  let cos_t = csqrt(cadd(cx(1, 0), cneg(cmul(sin_t, sin_t))));
  let kz2 = cmul(k2, cos_t);
  const bad = kz2.re < 0 || (kz2.re === 0 && kz2.im > 0);
  if (bad) {
    cos_t = cneg(cos_t);
    kz2 = cneg(kz2);
  }
  return { cos_t, kz2 };
}

/** Port of fresnel (eta-form is canonical). */
export function fresnel(pol: Pol, ci: number, ct: Cx, eta1: Cx, eta2: Cx): { G: Cx; tau: Cx } {
  if (pol === 'TE') {
    const den = cadd(cscale(eta2, ci), cmul(eta1, ct));
    const G = cdiv(csub(cscale(eta2, ci), cmul(eta1, ct)), den);
    const tau = cdiv(cscale(eta2, 2 * ci), den);
    return { G, tau };
  }
  const den = cadd(cmul(eta2, ct), cscale(eta1, ci));
  const G = cdiv(csub(cmul(eta2, ct), cscale(eta1, ci)), den);
  const tau = cdiv(cscale(eta2, 2 * ci), den);
  return { G, tau };
}

/**
 * Deterministic golden-section minimization (60 iterations) — replaces
 * MATLAB fminbnd, which does not exist in JS. Approved delta, see PORT_NOTES.
 */
function goldenMin(f: (x: number) => number, lo: number, hi: number): number {
  const invPhi = (Math.sqrt(5) - 1) / 2; // 0.618...
  let a = lo;
  let b = hi;
  let x1 = b - invPhi * (b - a);
  let x2 = a + invPhi * (b - a);
  let f1 = f(x1);
  let f2 = f(x2);
  for (let i = 0; i < 60; i++) {
    if (f1 < f2) {
      b = x2;
      x2 = x1;
      f2 = f1;
      x1 = b - invPhi * (b - a);
      f1 = f(x1);
    } else {
      a = x1;
      x1 = x2;
      f1 = f2;
      x2 = a + invPhi * (b - a);
      f2 = f(x2);
    }
  }
  return (a + b) / 2;
}

/** Port of brewster_angle: closed form for lossless non-magnetic TM, else scan+refine. */
function brewsterAngle(
  n1: Cx,
  n2: Cx,
  k2: Cx,
  eta1: Cx,
  eta2: Cx,
  pol: Pol,
  losslessBoth: boolean,
  muSame: boolean,
): { thB: number; src: BrewsterSrc } {
  if (losslessBoth && muSame) {
    if (pol === 'TM') {
      return { thB: Math.atan(n2.re / n1.re) * DEG, src: 'analytic' };
    }
    return { thB: NaN, src: 'none' };
  }
  const gammaAt = (tDeg: number): number => {
    const t = tDeg * RAD;
    const { cos_t } = snellCos(n1, n2, Math.sin(t), k2);
    return cabs(fresnel(pol, Math.cos(t), cos_t, eta1, eta2).G);
  };
  // coarse scan 0.02:0.02:89.98 (4499 points, same grid as MATLAB)
  const N = 4499;
  let gmin = Infinity;
  let idx = -1;
  for (let i = 0; i < N; i++) {
    const th = 0.02 * (i + 1);
    const g = gammaAt(th);
    if (g < gmin) {
      gmin = g;
      idx = i;
    }
  }
  if (idx > 0 && idx < N - 1 && gmin < 0.05) {
    const lo = 0.02 * idx; // th(idx-1) in MATLAB 1-based = 0.02*idx here
    const hi = 0.02 * (idx + 2);
    const thStar = goldenMin(gammaAt, lo, hi);
    if (gammaAt(thStar) < 1e-6) {
      return { thB: thStar, src: 'numeric' };
    }
  }
  return { thB: NaN, src: 'none' };
}

/** Solve for one or many incidence angles. Validates through defaults(). */
export function solve(input: Params | Record<string, unknown>): Solve {
  const P = defaults(input);
  const K = P.const;
  const theta = (Array.isArray(P.theta_i_deg) ? P.theta_i_deg : [P.theta_i_deg]).slice();
  const nth = theta.length;
  const ti = theta.map((d) => d * RAD);
  const ci = ti.map(Math.cos);
  const si = ti.map(Math.sin);

  const omega = 2 * Math.PI * P.f_Hz;
  const k0 = omega / K.c;
  const lambda0 = K.c / P.f_Hz;

  const isPEC = P.mode === 'pec';
  const lossless1 = P.sigma1 === 0;
  const lossless2 = P.sigma2 === 0;

  const m1 = matpar(P.eps1, P.mu1, P.sigma1, omega, k0, K.eta0, K.eps0);
  const n1 = m1.n;
  const eta1 = m1.eta;
  const k1 = m1.k;

  const sin_t: Cx[] = new Array(nth);
  const cos_t: Cx[] = new Array(nth);
  const kx: Cx[] = new Array(nth);
  const kz1: Cx[] = new Array(nth);
  const kz2: Cx[] = new Array(nth);
  const theta_r_deg = theta.slice();
  const theta_t_deg: number[] = new Array(nth).fill(NaN);
  const Gamma: Cx[] = new Array(nth);
  const tau: Cx[] = new Array(nth);
  const is_TIR: boolean[] = new Array(nth).fill(false);
  const alpha: number[] = new Array(nth).fill(NaN);
  const delta: number[] = new Array(nth).fill(NaN);
  const vx: number[] = new Array(nth).fill(NaN);

  let n2: Cx, eta2: Cx, k2: Cx, m2: MatPar | null;
  let theta_B_deg = NaN;
  let theta_B_src: BrewsterSrc = 'none';
  let theta_c_deg = NaN;

  if (isPEC) {
    // Perfect conductor: eta2 -> 0, no field for z > 0. Never divide by eta2.
    n2 = cx(Infinity, 0);
    eta2 = cx(0, 0);
    k2 = cx(Infinity, 0);
    m2 = null;
    for (let q = 0; q < nth; q++) {
      sin_t[q] = cx(NaN, NaN);
      cos_t[q] = cx(NaN, NaN);
      kx[q] = cscale(k1, si[q]!);
      kz1[q] = cscale(k1, ci[q]!);
      kz2[q] = cx(NaN, NaN);
      Gamma[q] = cx(-1, 0);
      tau[q] = cx(0, 0);
    }
  } else {
    m2 = matpar(P.eps2, P.mu2, P.sigma2, omega, k0, K.eta0, K.eps0);
    n2 = m2.n;
    eta2 = m2.eta;
    k2 = m2.k;
    const nRatio = cdiv(n1, n2);
    for (let q = 0; q < nth; q++) {
      const s = si[q]!;
      sin_t[q] = cscale(nRatio, s);
      const sc = snellCos(n1, n2, s, k2);
      cos_t[q] = sc.cos_t;
      kz2[q] = sc.kz2;
      kx[q] = cscale(k1, s);
      kz1[q] = cscale(k1, ci[q]!);
      const st = sin_t[q]!;
      if (Math.abs(st.im) < 1e-14 * Math.max(1, cabs(st)) && st.re <= 1) {
        theta_t_deg[q] = Math.asin(st.re) * DEG;
      }
      const ct = cos_t[q]!;
      is_TIR[q] = Math.abs(ct.re) <= 1e-12 * Math.max(1, cabs(ct)) && ct.im < 0;
      const fr = fresnel(P.pol, ci[q]!, ct, eta1, eta2);
      Gamma[q] = fr.G;
      tau[q] = fr.tau;
    }
    if (lossless1 && lossless2 && n1.re > n2.re) {
      theta_c_deg = Math.asin(n2.re / n1.re) * DEG;
    }
    const muSame = P.mu1 === P.mu2;
    const b = brewsterAngle(n1, n2, k2, eta1, eta2, P.pol, lossless1 && lossless2, muSame);
    theta_B_deg = b.thB;
    theta_B_src = b.src;
    for (let q = 0; q < nth; q++) {
      alpha[q] = -kz2[q]!.im;
      delta[q] = alpha[q]! > 0 ? 1 / alpha[q]! : Infinity;
      // MATLAB: vx = real(omega./kx) — complex division, then real part
      vx[q] = si[q]! > 0 ? cdiv(cx(omega), kx[q]!).re : Infinity;
    }
  }

  // power
  const R = Gamma.map((g) => cabs(g) ** 2);
  const T: number[] = new Array(nth);
  const denPower = ci.map((c, q) => cdiv(cx(c), conj(eta1)).re);
  for (let q = 0; q < nth; q++) {
    if (isPEC) {
      T[q] = 0;
    } else if (P.pol === 'TE') {
      T[q] = (cabs(tau[q]!) ** 2 * cdiv(cos_t[q]!, eta2).re) / denPower[q]!;
    } else {
      T[q] = (cabs(tau[q]!) ** 2 * cdiv(cos_t[q]!, conj(eta2)).re) / denPower[q]!;
    }
  }
  const Aabs = R.map((r, q) => 1 - r - T[q]!);
  const RplusT = R.map((r, q) => r + T[q]!);

  const absGamma = Gamma.map(cabs);
  const abstau = tau.map(cabs);
  const phaseGamma_deg = Gamma.map((g, q) => (absGamma[q]! < 1e-14 ? NaN : carg(g) * DEG));
  const phasetau_deg = tau.map((t, q) => (abstau[q]! < 1e-14 ? NaN : carg(t) * DEG));

  // regime
  const regime: Regime[] = new Array(nth);
  for (let q = 0; q < nth; q++) {
    if (isPEC) regime[q] = 'PEC';
    else if (!lossless1 || !lossless2) regime[q] = 'lossy';
    else if (is_TIR[q]) regime[q] = 'TIR';
    else if (Math.abs(theta[q]!) < 1e-12) regime[q] = 'normal';
    else regime[q] = 'oblique';
  }

  // medium constants for display
  const att1 = m1.att;
  const att2 = isPEC ? NaN : m2!.att;
  const skin1 = att1 > 0 ? 1 / att1 : Infinity;
  const skin2 = Number.isFinite(att2) && att2 > 0 ? 1 / att2 : Infinity;
  const tan1 = P.sigma1 / (omega * K.eps0 * P.eps1);
  const tan2 = P.sigma2 / (omega * K.eps0 * P.eps2);

  return {
    pol: P.pol,
    mode: P.mode,
    is_PEC: isPEC,
    P,
    n1,
    n2,
    eta1,
    eta2,
    k0,
    k1,
    k2,
    lambda0,
    lambda1: m1.lambda,
    lambda2: isPEC ? 0 : m2!.lambda,
    omega,
    eps1c: m1.eps_c,
    eps2c: isPEC ? cx(NaN, NaN) : m2!.eps_c,
    mu1c: m1.mu_c,
    mu2c: isPEC ? P.mu2 : m2!.mu_c,
    eps1: P.eps1,
    eps2: P.eps2,
    mu1: P.mu1,
    mu2: P.mu2,
    sigma1: P.sigma1,
    sigma2: P.sigma2,
    att1,
    att2,
    skin1,
    skin2,
    tan_delta1: tan1,
    tan_delta2: tan2,
    lossless1,
    lossless2,
    is_magnetic: P.mu1 !== 1 || P.mu2 !== 1,
    theta_i_deg: theta,
    theta_r_deg,
    theta_t_deg,
    theta_i_rad: ti,
    sin_i: si,
    cos_i: ci,
    sin_t,
    cos_t,
    kx,
    kz1,
    kz2,
    Gamma,
    tau,
    absGamma,
    phaseGamma_deg,
    abstau,
    phasetau_deg,
    R,
    T,
    RplusT,
    Aabs,
    theta_B_deg,
    theta_B_src,
    theta_c_deg,
    is_TIR,
    alpha,
    delta,
    vx,
    regime,
  };
}

/** Extract the scalar (single-angle) view used by fields, standing wave and UI. */
export function scalar(S: Solve, q = 0): ScalarSolve {
  return {
    pol: S.pol,
    mode: S.mode,
    is_PEC: S.is_PEC,
    P: S.P,
    n1: S.n1,
    n2: S.n2,
    eta1: S.eta1,
    eta2: S.eta2,
    k0: S.k0,
    k1: S.k1,
    k2: S.k2,
    lambda0: S.lambda0,
    lambda1: S.lambda1,
    lambda2: S.lambda2,
    omega: S.omega,
    eps1c: S.eps1c,
    eps2c: S.eps2c,
    mu1c: S.mu1c,
    mu2c: S.mu2c,
    eps1: S.eps1,
    eps2: S.eps2,
    mu1: S.mu1,
    mu2: S.mu2,
    sigma1: S.sigma1,
    sigma2: S.sigma2,
    att1: S.att1,
    att2: S.att2,
    skin1: S.skin1,
    skin2: S.skin2,
    tan_delta1: S.tan_delta1,
    tan_delta2: S.tan_delta2,
    lossless1: S.lossless1,
    lossless2: S.lossless2,
    is_magnetic: S.is_magnetic,
    theta_i_deg: S.theta_i_deg[q]!,
    theta_r_deg: S.theta_r_deg[q]!,
    theta_t_deg: S.theta_t_deg[q]!,
    theta_i_rad: S.theta_i_rad[q]!,
    sin_i: S.sin_i[q]!,
    cos_i: S.cos_i[q]!,
    sin_t: S.sin_t[q]!,
    cos_t: S.cos_t[q]!,
    kx: S.kx[q]!,
    kz1: S.kz1[q]!,
    kz2: S.kz2[q]!,
    Gamma: S.Gamma[q]!,
    tau: S.tau[q]!,
    absGamma: S.absGamma[q]!,
    phaseGamma_deg: S.phaseGamma_deg[q]!,
    abstau: S.abstau[q]!,
    phasetau_deg: S.phasetau_deg[q]!,
    R: S.R[q]!,
    T: S.T[q]!,
    RplusT: S.RplusT[q]!,
    Aabs: S.Aabs[q]!,
    theta_B_deg: S.theta_B_deg,
    theta_B_src: S.theta_B_src,
    theta_c_deg: S.theta_c_deg,
    is_TIR: S.is_TIR[q]!,
    alpha: S.alpha[q]!,
    delta: S.delta[q]!,
    vx: S.vx[q]!,
    regime: S.regime[q]!,
  };
}

/** Convenience: validate + solve + scalarize in one call. */
export function solveOne(input: Params | Record<string, unknown>): ScalarSolve {
  const S = solve(input);
  if (S.theta_i_deg.length !== 1) {
    throw new Error('solveOne needs a single incidence angle.');
  }
  return scalar(S, 0);
}