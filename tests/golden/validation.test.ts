/**
 * The 37 golden rows of docs/VALIDATION.md (MATLAB repo), at 1e-9.
 * Row 36 (magnetic TE Brewster): analytic 43.08872314 deg at 1e-8,
 * MATLAB numeric 43.08872411 deg at 2e-6.
 */
import { describe, it, expect } from 'vitest';
import { solveOne } from '../../src/core/solve';
import { standingWave } from '../../src/core/standingWave';
import { fieldsAt } from '../../src/core/fields';
import { cabs, csub, cmul, cscale } from '../../src/core/complex';
import { linspace } from '../unit/helpers';

const rel = (got: number, want: number, tol = 1e-9, what = '') => {
  const scale = Math.max(1, Math.abs(want));
  expect(Math.abs(got - want), `${what}: got ${got}, want ${want}`).toBeLessThanOrEqual(tol * scale);
};

describe('VALIDATION.md golden rows (37)', () => {
  const norm = solveOne({ eps1: 1, eps2: 2.25, pol: 'TE', theta_i_deg: 0 });
  const Wnorm = standingWave(norm, linspace(-3 * norm.lambda1, 0, 12001));
  const g45te = solveOne({ eps1: 1, eps2: 2.25, pol: 'TE', theta_i_deg: 45 });
  const g45tm = solveOne({ eps1: 1, eps2: 2.25, pol: 'TM', theta_i_deg: 45 });
  const brew = solveOne({ eps1: 1, eps2: 2.25, pol: 'TM', theta_i_deg: (Math.atan(1.5) * 180) / Math.PI });
  const ga30 = solveOne({ eps1: 2.25, eps2: 1, pol: 'TE', theta_i_deg: 30 });
  const ga60 = solveOne({ eps1: 2.25, eps2: 1, pol: 'TE', theta_i_deg: 60 });
  const pec = solveOne({ mode: 'pec', pol: 'TE', theta_i_deg: 0 });
  const Wpec = standingWave(pec, [-0.31 * pec.lambda1]);
  const tm50 = solveOne({ eps1: 1, eps2: 2.25, pol: 'TM', theta_i_deg: 50 });
  const fr4 = solveOne({ eps1: 1, eps2: 4.4, sigma2: 0.02, pol: 'TE', theta_i_deg: 45 });
  const fr4tm35 = solveOne({ eps1: 1, eps2: 4.4, sigma2: 0.02, pol: 'TM', theta_i_deg: 35 });
  const mag = solveOne({ eps1: 1, eps2: 2.25, mu2: 4, pol: 'TE', theta_i_deg: 0 });
  const magScan = solveOne({ eps1: 1, eps2: 2.25, mu2: 4, pol: 'TE', theta_i_deg: 1 });

  it('rows 1-5: air->glass normal incidence', () => {
    rel(norm.Gamma.re, -0.2, 1e-9, 'row1 Gamma');
    rel(norm.tau.re, 0.8, 1e-9, 'row2 tau');
    rel(norm.R, 0.04, 1e-9, 'row3 R');
    rel(norm.T, 0.96, 1e-9, 'row4 T');
    rel(Wnorm.swr, 1.5, 1e-9, 'row5 SWR');
  });

  it('rows 6-12: 45 deg and Brewster', () => {
    rel(g45te.Gamma.re, -0.3033370453, 1e-9, 'row6 Gamma_TE');
    rel(g45tm.Gamma.re, -0.09201336305, 1e-9, 'row7 Gamma_TM');
    rel(-g45tm.Gamma.re, 0.09201336305, 1e-9, 'row8 other-books sign');
    rel(g45te.theta_t_deg, 28.1255057, 1e-9, 'row9 theta_t');
    rel(brew.theta_B_deg, 56.30993247, 1e-9, 'row10 theta_B');
    expect(brew.absGamma, 'row11 |Gamma_TM(theta_B)|').toBeLessThan(1e-9);
    rel(brew.theta_t_deg, 33.69006753, 1e-9, 'row12 theta_t(theta_B)');
  });

  it('rows 13-17: glass->air critical and TIR', () => {
    rel(ga30.theta_c_deg, 41.8103149, 1e-9, 'row13 theta_c');
    rel(ga60.alpha, 17.37782889, 1e-9, 'row14 alpha');
    rel(ga60.delta, 0.05754458778, 1e-9, 'row15 delta');
    rel(ga60.absGamma, 1, 1e-9, 'row16 |Gamma_TE|');
    expect(Math.abs(ga60.T), 'row17 T').toBeLessThan(1e-9);
  });

  it('rows 18-20: PEC', () => {
    rel(pec.Gamma.re, -1, 1e-9, 'row18 Gamma');
    rel(Wpec.Js, 0.005308837459, 1e-9, 'row19 |Js|');
    rel(Wpec.Eenv[0]!, 1.859552972, 1e-9, 'row20 |Ey| at -0.31 lambda1');
  });

  it('rows 21-25: TM 50 deg boundary conditions and balance', () => {
    const xv = linspace(-2 * tm50.lambda0, 2 * tm50.lambda0, 41);
    let jE = 0, jH = 0, jEz = 0, jSz = 0;
    for (const x of xv) {
      const F = fieldsAt(tm50, x, 0);
      jE = Math.max(jE, cabs(csub(F.E1.x, F.E2.x)), cabs(csub(F.E1.y, F.E2.y)));
      jH = Math.max(jH, cabs(csub(F.H1.x, F.H2.x)), cabs(csub(F.H1.y, F.H2.y)));
      jEz = Math.max(jEz, cabs(csub(cscale(F.E1.z, tm50.eps1), cscale(F.E2.z, tm50.eps2))));
      jSz = Math.max(jSz, Math.abs(F.Sz1 - F.Sz2));
    }
    expect(jE, 'row21 tangential E jump').toBeLessThan(1e-9);
    expect(jH, 'row22 tangential H jump').toBeLessThan(1e-9);
    expect(jEz, 'row23 eps Ez jump').toBeLessThan(1e-9);
    expect(Math.abs(tm50.RplusT - 1), 'row24 R+T-1').toBeLessThan(1e-9);
    expect(jSz, 'row25 Sz jump').toBeLessThan(1e-9);
  });

  it('rows 26-32: lossy FR-4', () => {
    rel(fr4.eps2c.re, 4.4, 1e-9, 'row26 Re(eps_c)');
    rel(-fr4.eps2c.im, 0.3595020715, 1e-9, 'row27 -Im(eps_c)');
    rel(fr4.tan_delta2, 0.08170501625, 1e-9, 'row28 loss tangent');
    rel(fr4.att2, 1.794496971, 1e-9, 'row29 alpha');
    rel(fr4.skin2, 0.5572592298, 1e-9, 'row30 skin depth');
    expect(Math.abs(fr4.RplusT - 1), 'row31 R+T-1').toBeLessThan(1e-9);
    expect(Math.abs(fr4tm35.RplusT - 1), 'row32 R+T-1 TM 35').toBeLessThan(1e-9);
  });

  it('rows 33-36: magnetic medium', () => {
    rel(mag.n2.re, 3, 1e-9, 'row33 n2');
    rel(mag.eta2.re, 502.3070846, 1e-9, 'row34 eta2');
    rel(mag.Gamma.re, 0.1428571429, 1e-9, 'row35 Gamma_0');
    // analytic closed form: cos^2(theta_B) = 8/15
    const analytic = (Math.acos(Math.sqrt(8 / 15)) * 180) / Math.PI;
    rel(analytic, 43.08872314, 1e-8, 'row36 analytic');
    rel(magScan.theta_B_deg, 43.08872411, 2e-6, 'row36 MATLAB numeric');
    expect(magScan.theta_B_src).toBe('numeric');
  });

  it('row 37: TIR penetration-depth ratio', () => {
    const z = 0.2;
    const F1 = fieldsAt(ga60, 0, z);
    const F2 = fieldsAt(ga60, 0, z + ga60.delta);
    const m1 = Math.sqrt(cabs(F1.E.x) ** 2 + cabs(F1.E.y) ** 2 + cabs(F1.E.z) ** 2);
    const m2 = Math.sqrt(cabs(F2.E.x) ** 2 + cabs(F2.E.y) ** 2 + cabs(F2.E.z) ** 2);
    expect(Math.abs(m2 / m1 - Math.exp(-1)), 'row37').toBeLessThan(1e-9);
  });
});