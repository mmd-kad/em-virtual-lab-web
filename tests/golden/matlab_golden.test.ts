/**
 * Cross-language golden comparison against MATLAB-generated fixtures
 * (tools/export_golden.m, run under MATLAB R2024a on the ground-truth core).
 * TS must match to 1e-10 relative; numeric Brewster angles at 2e-6 absolute.
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solve, scalar } from '../../src/core/solve';
import { fieldsAt } from '../../src/core/fields';
import { standingWave } from '../../src/core/standingWave';
import { cabs, csub, type Cx } from '../../src/core/complex';

const FIXTURE = join(__dirname, '..', 'fixtures', 'matlab_golden.json');

type JNum = number | 'NaN' | 'Inf' | '-Inf';
interface Jcx { re: JNum; im: JNum }
interface JVec { x: Jcx; y: Jcx; z: Jcx }
interface Case {
  input: {
    mode: 'dielectric' | 'pec'; pol: 'TE' | 'TM'; f_Hz: number; theta_i_deg: number;
    eps1: number; mu1: number; sigma1: number; eps2: number; mu2: number; sigma2: number;
  };
  n1: Jcx; n2: Jcx; eta1: Jcx; eta2: Jcx;
  k0: JNum; k1: Jcx; k2: Jcx;
  lambda0: JNum; lambda1: JNum; lambda2: JNum;
  eps1c: Jcx; eps2c: Jcx;
  att1: JNum; att2: JNum; skin1: JNum; skin2: JNum;
  tan_delta1: JNum; tan_delta2: JNum;
  sin_i: JNum; cos_i: JNum; sin_t: Jcx; cos_t: Jcx;
  kx: Jcx; kz1: Jcx; kz2: Jcx; theta_t_deg: JNum;
  Gamma: Jcx; tau: Jcx; absGamma: JNum; phaseGamma_deg: JNum;
  abstau: JNum; phasetau_deg: JNum;
  R: JNum; T: JNum; Aabs: JNum;
  theta_B_deg: JNum; theta_B_src: string; theta_c_deg: JNum;
  is_TIR: boolean; alpha: JNum; delta: JNum; vx: JNum; regime: string;
  fields: Array<{ x: JNum; z: JNum; E: JVec; H: JVec; E1: JVec; E2: JVec; H1: JVec; H2: JVec; Sz1: JNum; Sz2: JNum }>;
  sw: { Eenv: JNum; Henv: JNum; swr: JNum; Js: JNum; rho_s: JNum };
}

const num = (v: JNum): number => (v === 'NaN' ? NaN : v === 'Inf' ? Infinity : v === '-Inf' ? -Infinity : v);
const cx = (v: Jcx): Cx => ({ re: num(v.re), im: num(v.im) });

function cmpNum(got: number, want: JNum, tol: number, tag: string): void {
  const w = num(want);
  if (Number.isNaN(w)) {
    expect(Number.isNaN(got), `${tag}: expected NaN, got ${got}`).toBe(true);
    return;
  }
  if (!Number.isFinite(w)) {
    expect(got, `${tag}: expected ${w}`).toBe(w);
    return;
  }
  const scale = Math.max(1e-30, Math.abs(w));
  expect(Math.abs(got - w) / scale, `${tag}: got ${got}, MATLAB ${w}`).toBeLessThan(tol);
}

function cmpCx(got: Cx, want: Jcx, tol: number, tag: string): void {
  const w = cx(want);
  if (Number.isNaN(w.re) || Number.isNaN(w.im)) {
    expect(Number.isNaN(got.re) || Number.isNaN(got.im), `${tag}: expected NaN`).toBe(true);
    return;
  }
  if (!Number.isFinite(w.re) || !Number.isFinite(w.im)) {
    expect(got.re, `${tag}.re`).toBe(w.re);
    expect(got.im, `${tag}.im`).toBe(w.im);
    return;
  }
  const scale = Math.max(1e-30, Math.hypot(w.re, w.im));
  expect(cabs(csub(got, w)) / scale, `${tag}: got ${got.re}${got.im >= 0 ? '+' : ''}${got.im}i, MATLAB ${w.re}+${w.im}i`).toBeLessThan(tol);
}

describe.skipIf(!existsSync(FIXTURE))('MATLAB golden fixtures (cross-language)', () => {
  const data = existsSync(FIXTURE)
    ? (JSON.parse(readFileSync(FIXTURE, 'utf8')) as { count: number; cases: Case[] })
    : { count: 0, cases: [] };

  it('fixture covers >= 300 cases and every regime', () => {
    expect(data.count).toBeGreaterThanOrEqual(300);
    const regimes = new Set(data.cases.map((c) => c.regime));
    for (const r of ['normal', 'oblique', 'TIR', 'lossy', 'PEC']) {
      expect(regimes.has(r), `regime ${r} covered`).toBe(true);
    }
  });

  it('all cases match MATLAB to 1e-10 relative (numeric Brewster 2e-6)', () => {
    for (let i = 0; i < data.cases.length; i++) {
      const c = data.cases[i]!;
      const S = solve({ ...c.input });
      const q = 0;
      const tag = `case#${i} ${c.input.pol} ${c.input.mode} th=${c.input.theta_i_deg} eps=[${c.input.eps1},${c.input.eps2}] mu=[${c.input.mu1},${c.input.mu2}] sig=[${c.input.sigma1},${c.input.sigma2}] f=${c.input.f_Hz}`;
      const tol = 1e-10;
      cmpCx(S.n1, c.n1, tol, `${tag} n1`);
      cmpCx(S.n2, c.n2, tol, `${tag} n2`);
      cmpCx(S.eta1, c.eta1, tol, `${tag} eta1`);
      cmpCx(S.eta2, c.eta2, tol, `${tag} eta2`);
      cmpNum(S.k0, c.k0, tol, `${tag} k0`);
      cmpCx(S.k1, c.k1, tol, `${tag} k1`);
      cmpCx(S.k2, c.k2, tol, `${tag} k2`);
      cmpNum(S.lambda0, c.lambda0, tol, `${tag} lambda0`);
      cmpNum(S.lambda1, c.lambda1, tol, `${tag} lambda1`);
      cmpNum(S.lambda2, c.lambda2, tol, `${tag} lambda2`);
      cmpCx(S.eps1c, c.eps1c, tol, `${tag} eps1c`);
      cmpCx(S.eps2c, c.eps2c, tol, `${tag} eps2c`);
      cmpNum(S.att1, c.att1, tol, `${tag} att1`);
      cmpNum(S.att2, c.att2, tol, `${tag} att2`);
      cmpNum(S.skin1, c.skin1, tol, `${tag} skin1`);
      cmpNum(S.skin2, c.skin2, tol, `${tag} skin2`);
      cmpNum(S.tan_delta1, c.tan_delta1, tol, `${tag} tan_delta1`);
      cmpNum(S.tan_delta2, c.tan_delta2, tol, `${tag} tan_delta2`);
      cmpNum(S.sin_i[q]!, c.sin_i, tol, `${tag} sin_i`);
      cmpNum(S.cos_i[q]!, c.cos_i, tol, `${tag} cos_i`);
      cmpCx(S.sin_t[q]!, c.sin_t, tol, `${tag} sin_t`);
      cmpCx(S.cos_t[q]!, c.cos_t, tol, `${tag} cos_t`);
      cmpCx(S.kx[q]!, c.kx, tol, `${tag} kx`);
      cmpCx(S.kz1[q]!, c.kz1, tol, `${tag} kz1`);
      cmpCx(S.kz2[q]!, c.kz2, tol, `${tag} kz2`);
      cmpNum(S.theta_t_deg[q]!, c.theta_t_deg, tol, `${tag} theta_t`);
      cmpCx(S.Gamma[q]!, c.Gamma, tol, `${tag} Gamma`);
      cmpCx(S.tau[q]!, c.tau, tol, `${tag} tau`);
      cmpNum(S.absGamma[q]!, c.absGamma, tol, `${tag} absGamma`);
      cmpNum(S.phaseGamma_deg[q]!, c.phaseGamma_deg, tol, `${tag} phaseGamma`);
      cmpNum(S.abstau[q]!, c.abstau, tol, `${tag} abstau`);
      cmpNum(S.phasetau_deg[q]!, c.phasetau_deg, tol, `${tag} phasetau`);
      cmpNum(S.R[q]!, c.R, tol, `${tag} R`);
      cmpNum(S.T[q]!, c.T, tol, `${tag} T`);
      cmpNum(S.Aabs[q]!, c.Aabs, tol, `${tag} Aabs`);
      cmpNum(S.theta_B_deg, c.theta_B_deg, c.theta_B_src === 'numeric' ? 2e-6 : tol, `${tag} theta_B`);
      expect(S.theta_B_src, `${tag} theta_B_src`).toBe(c.theta_B_src);
      cmpNum(S.theta_c_deg, c.theta_c_deg, tol, `${tag} theta_c`);
      expect(S.is_TIR[q]!, `${tag} is_TIR`).toBe(c.is_TIR);
      cmpNum(S.alpha[q]!, c.alpha, tol, `${tag} alpha`);
      cmpNum(S.delta[q]!, c.delta, tol, `${tag} delta`);
      cmpNum(S.vx[q]!, c.vx, tol, `${tag} vx`);
      expect(S.regime[q]!, `${tag} regime`).toBe(c.regime);

      // field samples
      const sc = scalar(S, q);
      for (const f of c.fields) {
        const F = fieldsAt(sc, num(f.x), num(f.z));
        const fv = (got: { x: Cx; y: Cx; z: Cx }, want: JVec, name: string) => {
          cmpCx(got.x, want.x, tol, `${tag} ${name}.x @(${f.x},${f.z})`);
          cmpCx(got.y, want.y, tol, `${tag} ${name}.y @(${f.x},${f.z})`);
          cmpCx(got.z, want.z, tol, `${tag} ${name}.z @(${f.x},${f.z})`);
        };
        fv(F.E, f.E, 'E');
        fv(F.H, f.H, 'H');
        fv(F.E1, f.E1, 'E1');
        fv(F.E2, f.E2, 'E2');
        fv(F.H1, f.H1, 'H1');
        fv(F.H2, f.H2, 'H2');
        cmpNum(F.Sz1, f.Sz1, tol, `${tag} Sz1`);
        cmpNum(F.Sz2, f.Sz2, tol, `${tag} Sz2`);
      }
      // standing wave sample
      const W = standingWave(sc, [-0.31 * sc.lambda1]);
      cmpNum(W.Eenv[0]!, c.sw.Eenv, tol, `${tag} sw.Eenv`);
      cmpNum(W.Henv[0]!, c.sw.Henv, tol, `${tag} sw.Henv`);
      cmpNum(W.swr, c.sw.swr, tol, `${tag} sw.swr`);
      cmpNum(W.Js, c.sw.Js, tol, `${tag} sw.Js`);
      cmpNum(W.rho_s, c.sw.rho_s, tol, `${tag} sw.rho_s`);
    }
  }, 300000);
});