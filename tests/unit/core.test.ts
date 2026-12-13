/**
 * Port of tests/test_core.m (T1-T12) from the MATLAB ground-truth repo,
 * with the same tolerances (Appendix A of the execution prompt).
 */
import { describe, it, expect } from 'vitest';
import { CONSTANTS } from '../../src/core/constants';
import { defaults, ValidationError, defaultParams } from '../../src/core/defaults';
import { solve, solveOne, scalar } from '../../src/core/solve';
import { fieldsAt } from '../../src/core/fields';
import { standingWave } from '../../src/core/standingWave';
import { angleSweep } from '../../src/core/angleSweep';
import { cabs, cdiv, cmul, cx, csub, cadd, cscale } from '../../src/core/complex';
import { expectClose, expectCloseArr, mulberry32, linspace } from './helpers';

const K = CONSTANTS;
const DEG = 180 / Math.PI;
const tiny = 1e-12;
const tol = 5e-4;

describe('T1 constants and media', () => {
  it('constants are self-consistent', () => {
    expectClose(K.c, 299792458, 0, 'c');
    expectClose(K.mu0, 4e-7 * Math.PI, 0, 'mu0');
    expectClose(K.eps0 * K.mu0 * K.c * K.c, 1, 1e-15, 'eps0*mu0*c^2');
    expectClose(K.eta0, K.mu0 * K.c, 0, 'eta0 = mu0*c');
    expectClose(K.eta0, 376.730313668, 1e-6, 'eta0 vs quoted value');
  });

  it('rejects invalid inputs with typed errors', () => {
    const bad: Array<[Record<string, unknown>, string]> = [
      [{ theta_i_deg: 90 }, 'thetaRange'],
      [{ theta_i_deg: -1 }, 'thetaRange'],
      [{ theta_i_deg: 89.95 }, 'thetaRange'],
      [{ eps2: 0 }, 'badeps2'],
      [{ eps2: 2e4 }, 'eps2Range'],
      [{ mu2: 0 }, 'badmu2'],
      [{ mu1: 1e5 }, 'mu1Range'],
      [{ sigma2: -1 }, 'badsigma2'],
      [{ sigma1: 2e9 }, 'sigma1Range'],
      [{ eps1: -2 }, 'badeps1'],
      [{ f_Hz: 1e5 }, 'freqRange'],
      [{ f_Hz: 2e11 }, 'freqRange'],
      [{ mode: 'superconductor' }, 'badMode'],
      [{ pol: 'X' }, 'badPol'],
      [{ view: { Nx: 77 } }, 'badNx'],
    ];
    for (const [ov, code] of bad) {
      expect(() => defaults(ov), JSON.stringify(ov)).toThrow(ValidationError);
      try {
        defaults(ov);
      } catch (e) {
        expect((e as ValidationError).code, JSON.stringify(ov)).toBe(code);
      }
    }
    expect(() => defaults(42)).toThrow(ValidationError);
  });

  it('media relations for eps = 1 and eps = 2.25', () => {
    const f = 1e9;
    let S = solveOne({ eps1: 1, eps2: 1, f_Hz: f });
    expectClose(S.n1.re, 1, 1e-15, 'n1');
    expectClose(S.n2.re, 1, 1e-15, 'n2');
    expectClose(S.eta1.re, K.eta0, 1e-9, 'eta1');
    expectClose(S.eta2.re, K.eta0, 1e-9, 'eta2');
    expectClose(S.lambda0, K.c / f, 0, 'lambda0');
    expectClose(S.omega, 2 * Math.PI * f, 0, 'omega');
    expectClose(S.k0, (2 * Math.PI) / S.lambda0, 1e-12, 'k0');

    S = solveOne({ eps2: 2.25 });
    expectClose(S.n2.re, 1.5, 1e-15, 'n2');
    expectClose(S.eta2.re, K.eta0 / 1.5, 1e-9, 'eta2');
    expectClose(S.k2.re, 1.5 * S.k0, 1e-9, 'k2');
    expectClose(S.lambda2, S.lambda0 / 1.5, 1e-15, 'lambda2');
    expectClose(S.k1.re, S.k0, 0, 'k1');
    expectClose(S.eta1.re * S.n1.re, S.eta2.re * S.n2.re, 1e-9, 'eta*n = eta0');
  });
});

describe('T2 reference values (textbook)', () => {
  it('air -> glass, normal incidence', () => {
    const S = solveOne({ eps1: 1, eps2: 2.25, pol: 'TE', theta_i_deg: 0 });
    expectClose(S.Gamma.re, -0.2, tiny, 'Gamma');
    expectClose(S.tau.re, 0.8, tiny, 'tau');
    expectClose(S.R, 0.04, tiny, 'R');
    expectClose(S.T, 0.96, tiny, 'T');
    expectClose(S.absGamma, 0.2, tiny, '|Gamma|');
    expectClose(S.phaseGamma_deg, 180, 1e-9, 'phase(Gamma)');

    const z = linspace(-3 * S.lambda1, 0, 12001);
    const W = standingWave(S, z);
    expectClose(W.swr, 1.5, tiny, 'SWR');
    expect(W.nodes.E.length === 0 || Math.min(...W.nodes.E.map(Math.abs)) < 1e-9).toBe(true);
    expect(W.antinodes.E.some((v) => Math.abs(v + S.lambda1 / 4) < 1e-9), 'first E max at -lambda1/4').toBe(true);
    expect(W.nodes.H.some((v) => Math.abs(v + S.lambda1 / 4) < 1e-9), 'first H node at -lambda1/4').toBe(true);
  });

  it('air -> glass, 45 deg, both polarizations', () => {
    const STE = solveOne({ eps1: 1, eps2: 2.25, pol: 'TE', theta_i_deg: 45 });
    const STM = solveOne({ eps1: 1, eps2: 2.25, pol: 'TM', theta_i_deg: 45 });
    expectClose(STE.Gamma.re, -0.3033, tol, 'Gamma_TE(45)');
    expectClose(STM.Gamma.re, -0.092, tol, 'Gamma_TM(45)');
    expectClose(STE.cos_t.re, Math.cos(28.1255 / DEG), tol, 'cos(theta_t)');
  });

  it('Brewster angle', () => {
    const SB = solveOne({ eps1: 1, eps2: 2.25, pol: 'TM', theta_i_deg: 56.309932474020215 });
    expectClose(SB.theta_B_deg, 56.31, 5e-3, 'theta_B');
    expect(SB.absGamma).toBeLessThan(1e-12);
    expectClose(SB.theta_t_deg, 33.69, 5e-3, 'theta_t(theta_B)');
    expectClose(SB.theta_i_deg + SB.theta_t_deg, 90, 1e-9, 'theta_i+theta_t=90');
  });

  it('glass -> air: critical angle and TIR', () => {
    const SG = solveOne({ eps1: 2.25, eps2: 1, pol: 'TE', theta_i_deg: 30 });
    expectClose(SG.theta_c_deg, 41.8103, 5e-4, 'theta_c');
    for (const pol of ['TE', 'TM'] as const) {
      const S60 = solveOne({ eps1: 2.25, eps2: 1, pol, theta_i_deg: 60 });
      expectClose(S60.absGamma, 1, tiny, `|Gamma_${pol}| TIR`);
      expect(Math.abs(S60.T)).toBeLessThan(1e-12);
      expectClose(S60.alpha / S60.k0, 0.8292, 5e-4, `alpha/k0 ${pol}`);
      expectClose(S60.delta / S60.lambda0, 0.1919, 5e-4, `delta/lambda0 ${pol}`);
      expect(S60.is_TIR).toBe(true);
    }
  });

  it('PEC, normal incidence', () => {
    const SP = solveOne({ mode: 'pec', pol: 'TE', theta_i_deg: 0 });
    expectClose(SP.Gamma.re, -1, 0, 'Gamma');
    expectClose(SP.tau.re, 0, 0, 'tau');
    expectClose(SP.R, 1, 0, 'R');
    expectClose(SP.T, 0, 0, 'T');
    const z = linspace(-2 * SP.lambda1, 0, 8001);
    const W = standingWave(SP, z);
    const zs = z.slice(499, 750);
    expectCloseArr(
      W.Eenv.slice(499, 750),
      zs.map((v) => 2 * Math.abs(Math.sin(SP.k1.re * v))),
      tiny,
      'PEC Eenv',
    );
    expectCloseArr(
      W.Henv.slice(499, 750),
      zs.map((v) => (2 * Math.abs(Math.cos(SP.k1.re * v))) / K.eta0),
      tiny,
      'PEC Henv',
    );
    for (let m = 0; m <= 3; m++) {
      expect(W.nodes.E.some((v) => Math.abs(v + (m * SP.lambda1) / 2) < 1e-9), `PEC E node m=${m}`).toBe(true);
    }
    expect(W.swr).toBe(Infinity);
  });
});

describe('T3 boundary conditions on the field arrays', () => {
  it('tangential E/H, eps*Ez and Hz continuous; totals branch correctly', () => {
    const rng = mulberry32(7);
    const tolT = 1e-12;
    const tolN = 1e-11;
    interface Case { pol: 'TE' | 'TM'; eps1: number; eps2: number; theta: number }
    const cases: Case[] = [];
    const pairs: Array<[number, number]> = [[1, 2.25], [2.25, 1], [1, 9], [1, 1.44]];
    for (const pol of ['TE', 'TM'] as const) {
      for (const [e1, e2] of pairs) {
        for (const th of [0, 0.5, 12.3, 30, 45, 60.3, 78.9]) {
          cases.push({ pol, eps1: e1, eps2: e2, theta: th });
        }
      }
    }
    for (let q = 0; q < 6; q++) {
      cases.push({
        pol: q % 2 === 0 ? 'TE' : 'TM',
        eps1: 1 + 3 * rng(),
        eps2: 1 + 6 * rng(),
        theta: 89.9 * rng(),
      });
    }
    for (const cs of cases) {
      const S = solveOne({ pol: cs.pol, eps1: cs.eps1, eps2: cs.eps2, theta_i_deg: cs.theta });
      const xv = linspace(-2 * S.lambda0, 2 * S.lambda0, 41);
      const tag = `${cs.pol} eps=[${cs.eps1},${cs.eps2}] th=${cs.theta}`;
      let jEx = 0, jEy = 0, jHx = 0, jHy = 0, jEz = 0, jHz = 0;
      for (const x of xv) {
        const F = fieldsAt(S, x, 0);
        jEx = Math.max(jEx, cabs(csub(F.E1.x, F.E2.x)));
        jEy = Math.max(jEy, cabs(csub(F.E1.y, F.E2.y)));
        jHx = Math.max(jHx, cabs(csub(F.H1.x, F.H2.x)));
        jHy = Math.max(jHy, cabs(csub(F.H1.y, F.H2.y)));
        jEz = Math.max(jEz, cabs(csub(cscale(F.E1.z, cs.eps1), cscale(F.E2.z, cs.eps2))));
        jHz = Math.max(jHz, cabs(csub(F.H1.z, F.H2.z)));
      }
      expect(jEx, `Ex jump ${tag}`).toBeLessThan(tolT);
      expect(jEy, `Ey jump ${tag}`).toBeLessThan(tolT);
      expect(jHx, `Hx jump ${tag}`).toBeLessThan(tolT);
      expect(jHy, `Hy jump ${tag}`).toBeLessThan(tolT);
      expect(jEz, `eps*Ez jump ${tag}`).toBeLessThan(tolN * Math.max(1, cs.eps2));
      expect(jHz, `Hz jump ${tag}`).toBeLessThan(tolN);

      for (const x of xv) {
        const Fm = fieldsAt(S, x, -0.13 * S.lambda0);
        const Fp = fieldsAt(S, x, 0.13 * S.lambda0);
        expect(cabs(csub(Fm.E.x, Fm.E1.x)), `total=E1 ${tag}`).toBeLessThan(1e-15);
        expect(cabs(csub(Fp.E.x, Fp.E2.x)), `total=E2 ${tag}`).toBeLessThan(1e-15);
      }
    }
  });

  it('PEC: tangential E vanishes at the surface, medium 2 empty', () => {
    for (const pol of ['TE', 'TM'] as const) {
      for (const th of [0, 22.5, 60, 89.9]) {
        const S = solveOne({ mode: 'pec', pol, theta_i_deg: th });
        const xv = linspace(-2 * S.lambda0, 2 * S.lambda0, 31);
        for (const x of xv) {
          const F0 = fieldsAt(S, x, 0);
          expect(cabs(F0.E.x), `PEC Ex ${pol} ${th}`).toBeLessThan(1e-14);
          expect(cabs(F0.E.y), `PEC Ey ${pol} ${th}`).toBeLessThan(1e-14);
          const Fp = fieldsAt(S, x, 0.25 * S.lambda1);
          expect(cabs(Fp.E.x) + cabs(Fp.E.y) + cabs(Fp.E.z)).toBe(0);
        }
      }
    }
  });
});

describe('T4 power balance and Poynting continuity', () => {
  it('R+T=1, TIR region, Sz continuity, transmitted Sz > 0', () => {
    const th = linspace(0, 89.9, 180);
    for (const pol of ['TE', 'TM'] as const) {
      let S = solve({ pol, eps1: 1, eps2: 4, theta_i_deg: th });
      expectCloseArr(S.RplusT, 1, tiny, `R+T air->eps4 ${pol}`);
      S = solve({ pol, eps1: 4, eps2: 1, theta_i_deg: th });
      expectCloseArr(S.RplusT, 1, tiny, `R+T eps4->air ${pol}`);
      for (let q = 0; q < th.length; q++) {
        if (S.is_TIR[q]) {
          expectClose(S.R[q]!, 1, tiny, `R=1 TIR ${pol}`);
          expect(Math.abs(S.T[q]!)).toBeLessThan(1e-12);
        }
      }
      for (const q of [4, 19, 39, 59, 79, 178]) {
        const Sq = solveOne({ pol, eps1: 4, eps2: 1, theta_i_deg: th[q]! });
        const xv = linspace(-1, 1, 7).map((v) => v * Sq.lambda0);
        let s1 = 0, s2 = 0;
        for (const x of xv) {
          const F = fieldsAt(Sq, x, 0);
          s1 += F.Sz1 / xv.length;
          s2 += F.Sz2 / xv.length;
        }
        const sc = Math.max(Math.abs(s1), Math.abs(s2));
        expect(Math.abs(s1 - s2), `Sz jump ${pol} ${th[q]}`).toBeLessThanOrEqual(1e-9 * sc + 1e-12);
      }
      const Sn = solveOne({ pol, eps1: 1, eps2: 2.25, theta_i_deg: 30 });
      const xv = linspace(-1, 1, 5).map((v) => v * Sn.lambda0);
      let szMean = 0;
      for (const x of xv) {
        for (const z of [0.5 * Sn.lambda2, 1.5 * Sn.lambda2]) {
          szMean += fieldsAt(Sn, x, z).Sz2 / (xv.length * 2);
        }
      }
      expect(szMean, `transmitted Sz > 0 ${pol}`).toBeGreaterThan(0);
    }
  });
});

describe('T5 eta-form vs n-form, tau identities', () => {
  it('identities hold to 1e-13', () => {
    const pairs: Array<[number, number]> = [[1, 2.25], [2.25, 1], [1, 9], [2.25, 2.25], [1, 1.21]];
    for (const [e1, e2] of pairs) {
      for (const pol of ['TE', 'TM'] as const) {
        for (const th of [0, 10, 41.8103, 55, 60, 75]) {
          const S = solveOne({ pol, eps1: e1, eps2: e2, theta_i_deg: th });
          const n1 = S.n1, n2 = S.n2, ci = cx(S.cos_i), ct = S.cos_t;
          const tag = `${pol} (${e1},${e2},${th})`;
          if (pol === 'TE') {
            const Gn = cdiv(csub(cmul(n1, ci), cmul(n2, ct)), cadd(cmul(n1, ci), cmul(n2, ct)));
            const taun = cdiv(cscale(cmul(n1, ci), 2), cadd(cmul(n1, ci), cmul(n2, ct)));
            expect(cabs(csub(S.Gamma, Gn)), `eta vs n Gamma_TE ${tag}`).toBeLessThan(1e-13);
            expect(cabs(csub(S.tau, cadd(S.Gamma, cx(1)))), `tau=1+G ${tag}`).toBeLessThan(1e-13);
            expect(cabs(csub(S.tau, taun)), `tau n-form ${tag}`).toBeLessThan(1e-13);
          } else {
            const Gn = cdiv(csub(cmul(n1, ct), cmul(n2, ci)), cadd(cmul(n1, ct), cmul(n2, ci)));
            expect(cabs(csub(S.Gamma, Gn)), `eta vs n Gamma_TM ${tag}`).toBeLessThan(1e-13);
            const taun = cdiv(cscale(cmul(n1, ci), 2), cadd(cmul(n1, ct), cmul(n2, ci)));
            expect(cabs(csub(S.tau, taun)), `tau_TM n-form ${tag}`).toBeLessThan(1e-13);
            expect(cabs(csub(cadd(cx(1), S.Gamma), cmul(S.tau, cdiv(ct, ci)))), `1+G=tau ct/ci ${tag}`).toBeLessThan(1e-13);
          }
        }
      }
    }
  });
});

describe('T6 Snell and kx conservation', () => {
  it('Snell, theta_r, kx, theta_t', () => {
    const th = linspace(0, 89.9, 180);
    for (const pol of ['TE', 'TM'] as const) {
      const S = solve({ pol, eps1: 1, eps2: 2.25, theta_i_deg: th });
      for (let q = 0; q < th.length; q++) {
        if (!S.is_TIR[q]) {
          expectClose(S.n1.re * S.sin_i[q]!, S.n2.re * S.sin_t[q]!.re, 1e-14, 'Snell');
          expectClose(S.kx[q]!.re, (S.k2.re * S.sin_t[q]!.re), 1e-9, 'kx = k2 sin_t');
          expectClose(S.theta_t_deg[q]!, Math.asin(S.sin_t[q]!.re) * DEG, 1e-12, 'theta_t asin');
          expect(S.theta_t_deg[q]!).toBeGreaterThanOrEqual(0);
          expect(S.theta_t_deg[q]!).toBeLessThanOrEqual(90);
        }
        expectClose(S.theta_r_deg[q]!, S.theta_i_deg[q]!, 0, 'theta_r');
        expectClose(S.kx[q]!.re, S.k1.re * S.sin_i[q]!, 0, 'kx = k1 sin_i');
      }
    }
  });
});

describe('T7 limits', () => {
  it('normal incidence TE=TM; grazing; matched; Stokes; sign change', () => {
    const STE = solveOne({ pol: 'TE', eps1: 1, eps2: 4.41, theta_i_deg: 0 });
    const STM = solveOne({ pol: 'TM', eps1: 1, eps2: 4.41, theta_i_deg: 0 });
    expectClose(STE.Gamma.re, STM.Gamma.re, 1e-14, 'Gamma_TE=Gamma_TM(0)');
    expectClose(STE.tau.re, STM.tau.re, 1e-14, 'tau(0)');
    expectClose(STE.Gamma.re, (1 - 2.1) / (1 + 2.1), 1e-14, '(1-n)/(1+n)');

    const th = [60, 80, 89, 89.9, 89.99, 89.999];
    const limits = { ...defaultParams().limits, theta_deg: [0, 89.9999] as [number, number] };
    const SGE = solve({ pol: 'TE', eps1: 1, eps2: 2.25, theta_i_deg: th, limits });
    const SGM = solve({ pol: 'TM', eps1: 1, eps2: 2.25, theta_i_deg: th, limits });
    const dE = SGE.Gamma.map((g) => cabs(cadd(g, cx(1))));
    const dM = SGM.Gamma.map((g) => cabs(csub(g, cx(1))));
    for (let i = 1; i < th.length; i++) {
      expect(dE[i]!, 'Gamma_TE -> -1 monotone').toBeLessThan(dE[i - 1]!);
      expect(dM[i]!, 'Gamma_TM -> +1 monotone').toBeLessThan(dM[i - 1]!);
      expect(SGE.R[i]!).toBeGreaterThan(SGE.R[i - 1]!);
      expect(SGM.R[i]!).toBeGreaterThan(SGM.R[i - 1]!);
    }
    expect(dE[dE.length - 1]!).toBeLessThan(1e-3);
    expect(dM[dM.length - 1]!).toBeLessThan(1e-3);
    expectClose(SGE.R[SGE.R.length - 1]!, 1, 1e-3, 'R->1 TE');
    expectClose(SGM.R[SGM.R.length - 1]!, 1, 1e-3, 'R->1 TM');

    for (const pol of ['TE', 'TM'] as const) {
      // MATLAB T7 uses the grid 0:2:89.9. The ported case used
      // linspace(0, 89.9, 46), whose last point (89.9 deg) is where the
      // matched-media form suffers catastrophic cancellation: |Gamma| reaches
      // 4.6e-13 there, above the 1e-13 identity tolerance, while on MATLAB's
      // grid the maximum is 1.9e-14. Same physics, MATLAB's grid.
      const grid: number[] = [];
      for (let t = 0; t <= 89.9; t += 2) grid.push(t);
      const S = solve({ pol, eps1: 3.4, eps2: 3.4, theta_i_deg: grid });
      expectCloseArr(S.Gamma.map((g) => g.re), 0, 1e-13, `matched Gamma ${pol}`);
      expectCloseArr(S.tau.map((t) => t.re), 1, 1e-13, `matched tau ${pol}`);
      expectCloseArr(S.R, 0, 1e-13, `matched R ${pol}`);
      expectCloseArr(S.T, 1, 1e-13, `matched T ${pol}`);

      const S12 = solveOne({ pol, eps1: 1, eps2: 4, theta_i_deg: 33 });
      const S21 = solveOne({ pol, eps1: 4, eps2: 1, theta_i_deg: S12.theta_t_deg });
      expect(S21.is_TIR).toBe(false);
      expect(cabs(cadd(S12.Gamma, S21.Gamma)), `Stokes ${pol}`).toBeLessThan(1e-13);
      const Sa = solveOne({ pol, eps1: 1, eps2: 4, theta_i_deg: 0 });
      const Sb = solveOne({ pol, eps1: 4, eps2: 1, theta_i_deg: 0 });
      expect(cabs(cadd(Sa.Gamma, Sb.Gamma)), `reciprocity ${pol}`).toBeLessThan(1e-14);
    }

    const SB = solve({ pol: 'TM', eps1: 1, eps2: 2.25, theta_i_deg: [56, 57] });
    expect(SB.Gamma[0]!.re).toBeLessThan(0);
    expect(SB.Gamma[1]!.re).toBeGreaterThan(0);
    expect(Math.abs(SB.Gamma[0]!.re)).toBeLessThan(0.01);
  });
});

describe('T8 evanescent field (TIR)', () => {
  it('decay, penetration depth, phase velocity, zero power', () => {
    for (const pol of ['TE', 'TM'] as const) {
      const S = solveOne({ pol, eps1: 2.25, eps2: 1, theta_i_deg: 60 });
      expect(S.cos_t.im).toBeLessThan(0);
      expectClose(S.cos_t.re, 0, tiny, 'Re(cos_t)=0');
      expect(S.alpha).toBeGreaterThan(0);

      const z2 = linspace(0.02, 3, 300);
      const mag: number[] = [];
      for (const z of z2) {
        const F = fieldsAt(S, 0, z);
        mag.push(Math.sqrt(cabs(F.E.x) ** 2 + cabs(F.E.y) ** 2 + cabs(F.E.z) ** 2));
      }
      const maxMag = Math.max(...mag);
      for (let i = 1; i < mag.length; i++) {
        expect(mag[i]! - mag[i - 1]!, 'monotone decay').toBeLessThanOrEqual(1e-12 * maxMag);
      }
      const dz = z2[1]! - z2[0]!;
      for (let i = 1; i < mag.length; i++) {
        expectClose(mag[i]! / mag[i - 1]!, Math.exp(-S.alpha * dz), 1e-9, 'exp(-alpha dz)');
      }
      expectClose(Math.exp(-S.alpha * S.delta), Math.exp(-1), tiny, 'exp(-alpha delta)');
      expectClose(S.kx.im, 0, 0, 'kx real');
      expectClose(S.kx.re, S.k1.re * S.sin_i, 0, 'kx = k1 sin_i');
      expectClose(S.vx, S.omega / S.kx.re, 1e-6, 'vx');
      expect(S.vx).toBeLessThan(K.c / S.n2.re);
      expect(S.vx).toBeGreaterThan(K.c / S.n1.re);
      for (const z of [0.1, 1, 2]) {
        for (const x of [-S.lambda0, 0, S.lambda0]) {
          expect(Math.abs(fieldsAt(S, x, z).Sz2), 'Sz2=0 in TIR').toBeLessThan(1e-12);
        }
      }
    }
  });
});

describe('T9 nodes and antinodes: analytic vs numeric', () => {
  it('every analytic extremum has a numeric partner within 2.5 grid steps', () => {
    interface Case { mode: 'dielectric' | 'pec'; pol: 'TE' | 'TM'; theta: number; eps1: number; eps2: number }
    const cases: Case[] = [];
    for (const pol of ['TE', 'TM'] as const) {
      for (const th of [0, 30, 60]) cases.push({ mode: 'pec', pol, theta: th, eps1: 1, eps2: 1 });
      cases.push({ mode: 'dielectric', pol, theta: 0, eps1: 1, eps2: 2.25 });
    }
    cases.push({ mode: 'dielectric', pol: 'TE', theta: 40, eps1: 1, eps2: 4 });
    cases.push({ mode: 'dielectric', pol: 'TM', theta: 70, eps1: 1, eps2: 4 });

    for (const cs of cases) {
      const S = solveOne({ mode: cs.mode, pol: cs.pol, eps1: cs.eps1, eps2: cs.eps2, theta_i_deg: cs.theta });
      const npts = 20001;
      const z = linspace(-4 * S.lambda1, 0, npts);
      const step = z[1]! - z[0]!;
      const W = standingWave(S, z);
      const tag = `${cs.mode} ${cs.pol} ${cs.theta}`;
      const zmin = z[0]!, zmax = z[z.length - 1]!;
      const match = (za: number[], zn: number[], what: string) => {
        for (const a of za) {
          if (a <= zmin + 3 * step || a >= zmax - 3 * step) continue;
          const nearest = zn.length ? Math.min(...zn.map((v) => Math.abs(v - a))) : Infinity;
          expect(nearest, `${what} ${tag} z=${a}`).toBeLessThanOrEqual(2.5 * step);
        }
      };
      match(W.nodes.E, W.nodes_num.E, 'E nodes');
      match(W.nodes.H, W.nodes_num.H, 'H nodes');
      match(W.antinodes.E, W.antinodes_num.E, 'E antinodes');
      expect(W.nodes_num.E.length, `count ${tag}`).toBeGreaterThanOrEqual(W.nodes.E.length - 2);
      if (W.nodes.E.length > 2) {
        const d = W.nodes.E.slice(1).map((v, i) => v - W.nodes.E[i]!);
        expectCloseArr(d, S.lambda1 / (2 * S.cos_i), 2 * step, `spacing ${tag}`);
      }
    }
  });
});

describe('T10 angle sweep consistency', () => {
  it('sweep equals single solves; special angles; TIR region', () => {
    const P = defaults({ eps1: 1, eps2: 4, pol: 'TE' });
    const th = [0, 17.5, 45, 60, 80, 89.9];
    const C = angleSweep(P, th);
    expectCloseArr(C.theta_deg, th, 0, 'theta echo');
    for (const pol of ['TE', 'TM'] as const) {
      const S = solve({ pol, eps1: 1, eps2: 4, theta_i_deg: th });
      const Cp = pol === 'TE' ? C.TE : C.TM;
      for (let q = 0; q < th.length; q++) {
        expect(cabs(csub(Cp.Gamma[q]!, S.Gamma[q]!))).toBeLessThan(1e-15);
        expect(cabs(csub(Cp.tau[q]!, S.tau[q]!))).toBeLessThan(1e-15);
        expectClose(Cp.R[q]!, S.R[q]!, 1e-15, 'sweep R');
        expectClose(Cp.T[q]!, S.T[q]!, 1e-15, 'sweep T');
      }
    }
    const S = solveOne({ pol: 'TM', eps1: 1, eps2: 4, theta_i_deg: 0 });
    expectClose(C.theta_B_TM_deg, S.theta_B_deg, 1e-15, 'sweep theta_B TM');
    expect(Number.isNaN(C.theta_B_deg)).toBe(true);
    expect(Number.isNaN(C.theta_B_TE_deg)).toBe(true);
    expectClose(C.theta_c_deg, S.theta_c_deg, 1e-15, 'sweep theta_c');

    const C1 = angleSweep(P, [37]);
    const S1 = solveOne({ pol: 'TE', eps1: 1, eps2: 4, theta_i_deg: 37 });
    expect(cabs(csub(C1.TE.Gamma[0]!, S1.Gamma))).toBe(0);
    expectClose(C1.TE.T[0]!, S1.T, 0, 'single-angle T');
    expectClose(C1.theta_deg[0]!, 37, 0, 'single-angle theta');

    // MATLAB T10 sweeps 0:0.5:89.9, which contains exactly 45 deg. The ported
    // case used linspace(0, 89.9, 180), whose grid never lands on 45 (step
    // 0.50223...), so the "45 deg is in the sweep" check could not pass.
    const half: number[] = [];
    for (let t = 0; t <= 89.9 + 1e-9; t += 0.5) half.push(Math.round(t * 10) / 10);
    const C2 = angleSweep(defaults({ eps1: 4, eps2: 1 }), half);
    expect(C2.regimeTE.some((r) => r === 'TIR')).toBe(true);
    expectClose(C2.theta_c_deg, 30, tiny, 'theta_c n1=2 n2=1');
    const m = C2.theta_deg.findIndex((t) => Math.abs(t - 45) < 1e-9);
    expect(m).toBeGreaterThanOrEqual(0);
    expectClose(C2.TE.R[m]!, 1, tiny, 'R TE TIR');
    expectClose(C2.TM.R[m]!, 1, tiny, 'R TM TIR');
    expectClose(C2.TE.T[m]!, 0, tiny, 'T TE TIR');
    expectClose(C2.TM.T[m]!, 0, tiny, 'T TM TIR');
  });
});

describe('T11 lossy media', () => {
  it('eps_c, tan_delta, alpha, skin, regime, power, decay, BCs', () => {
    const f = 1e9;
    const w = 2 * Math.PI * f;
    const epsr = 2.25;
    const s2 = 0.01;
    const S = solve({ eps2: epsr, sigma2: s2, theta_i_deg: [0, 30] });
    expectClose(S.eps2c.re, epsr, tiny, 'Re(eps_c)');
    expectClose(S.eps2c.im, -s2 / (w * K.eps0), tiny, 'Im(eps_c)');
    const tan_d = s2 / (w * K.eps0 * epsr);
    expectClose(S.tan_delta2, tan_d, tiny, 'tan_delta');
    const alpha_exp = S.k0 * Math.sqrt(epsr) * Math.sqrt((Math.sqrt(1 + tan_d ** 2) - 1) / 2);
    expectClose(S.att2, alpha_exp, 1e-9 * alpha_exp, 'alpha closed form');
    expectClose(S.skin2, 1 / alpha_exp, 1e-9 / alpha_exp, 'skin');
    expect(S.is_TIR.some(Boolean)).toBe(false);
    for (const r of S.regime) expect(r).toBe('lossy');
    expectCloseArr(S.RplusT, 1, tiny, 'R+T lossy');
    for (const a of S.Aabs) expect(Math.abs(a)).toBeLessThan(tiny);
    for (const a of S.absGamma) expect(a).toBeLessThan(1);
    const S0 = solve({ eps2: epsr, theta_i_deg: [0, 30] });
    expect(Math.abs(S.absGamma[0]! - S0.absGamma[0]!)).toBeGreaterThan(1e-3);

    const Ssc = solveOne({ eps2: epsr, sigma2: s2, theta_i_deg: 0 });
    const z2 = linspace(0.02, 2, 40);
    const mag: number[] = [];
    const sz: number[] = [];
    for (const z of z2) {
      const F = fieldsAt(Ssc, 0, z);
      mag.push(Math.sqrt(cabs(F.E2.x) ** 2 + cabs(F.E2.y) ** 2 + cabs(F.E2.z) ** 2));
      sz.push(F.Sz2);
    }
    const dz = z2[1]! - z2[0]!;
    for (let i = 1; i < mag.length; i++) {
      expectClose(mag[i]! / mag[i - 1]!, Math.exp(-Ssc.att2 * dz), 1e-9, '|Et| decay');
      expect(sz[i]!).toBeGreaterThan(0);
      expectClose(sz[i]! / sz[i - 1]!, Math.exp(-2 * Ssc.att2 * dz), 1e-9, 'power decay');
    }

    for (const pol of ['TE', 'TM'] as const) {
      for (const th of [0, 35, 70]) {
        const Sl = solveOne({ pol, eps2: epsr, sigma2: s2, theta_i_deg: th });
        const xv = linspace(-2 * Sl.lambda0, 2 * Sl.lambda0, 21);
        for (const x of xv) {
          const Fl = fieldsAt(Sl, x, 0);
          expect(cabs(csub(Fl.E1.x, Fl.E2.x)), `lossy Ex ${pol} ${th}`).toBeLessThan(1e-12);
          expect(cabs(csub(Fl.E1.y, Fl.E2.y)), `lossy Ey ${pol} ${th}`).toBeLessThan(1e-12);
          expect(cabs(csub(Fl.H1.y, Fl.H2.y)), `lossy Hy ${pol} ${th}`).toBeLessThan(1e-12);
          const jn = cabs(csub(cmul(Sl.eps1c, Fl.E1.z), cmul(Sl.eps2c, Fl.E2.z)));
          expect(jn, `lossy eps_c Ez ${pol} ${th}`).toBeLessThan(1e-11);
          expect(cabs(csub(Fl.H1.z, Fl.H2.z)), `lossy Hz ${pol} ${th}`).toBeLessThan(1e-11);
        }
      }
      const Sb = solve({ pol, eps2: epsr, sigma2: s2, theta_i_deg: [0, 25, 50, 80] });
      expectCloseArr(Sb.RplusT, 1, tiny, `R+T lossy ${pol}`);
      for (const a of Sb.absGamma) expect(a).toBeLessThan(1);
    }

    const Sz = solveOne({ eps2: epsr, sigma2: 0, theta_i_deg: 45 });
    const Sref = solveOne({ eps2: epsr, theta_i_deg: 45 });
    expect(cabs(csub(Sz.Gamma, Sref.Gamma))).toBeLessThan(1e-15);
  });
});

describe('T12 magnetic media', () => {
  it('n, eta, Gamma_0, TE Brewster, no TM Brewster, analytic restore', () => {
    const eps2 = 2.25;
    const mu2 = 4;
    let S = solveOne({ eps2, mu2, theta_i_deg: 0 });
    expect(S.is_magnetic).toBe(true);
    expectClose(S.n2.re, Math.sqrt(eps2 * mu2), tiny, 'n2');
    expectClose(S.eta2.re, K.eta0 * Math.sqrt(mu2 / eps2), 1e-9, 'eta2');
    expectClose(S.Gamma.re, (Math.sqrt(mu2 / eps2) - 1) / (Math.sqrt(mu2 / eps2) + 1), tiny, 'Gamma_0');

    const th = linspace(0, 89.9, 180);
    S = scalar(solve({ eps2, mu2, theta_i_deg: th }));
    const Sv = solve({ eps2, mu2, theta_i_deg: th });
    expectCloseArr(Sv.RplusT, 1, tiny, 'R+T magnetic');
    expectClose(Sv.att2, 0, 1e-15, 'att2');
    for (const r of Sv.regime) expect(r === 'oblique' || r === 'normal').toBe(true);

    const A = (1 * (1 * 1 - eps2 * mu2)) / (1 * (1 - eps2 * eps2));
    expect(A).toBeGreaterThan(1);
    const STM = solveOne({ pol: 'TM', eps2, mu2, theta_i_deg: 10 });
    expect(Number.isNaN(STM.theta_B_deg)).toBe(true);

    const aTE = (1 * ((eps2 * mu2) / 1 - 1)) / (mu2 * mu2 - 1);
    expect(aTE).toBeGreaterThan(0);
    expect(aTE).toBeLessThan(1);
    const thB = Math.acos(Math.sqrt(aTE)) * DEG;
    const STEb = solveOne({ pol: 'TE', eps2, mu2, theta_i_deg: thB });
    expect(STEb.absGamma).toBeLessThan(1e-9);
    const SScan = solveOne({ pol: 'TE', eps2, mu2, theta_i_deg: 1 });
    expect(Number.isFinite(SScan.theta_B_deg)).toBe(true);
    expect(Math.abs(SScan.theta_B_deg - thB)).toBeLessThan(0.06);
    expect(SScan.theta_B_src).toBe('numeric');
    expect(Number.isNaN(SScan.theta_c_deg)).toBe(true);

    const Snm = solveOne({ pol: 'TM', eps2, mu2: 1, theta_i_deg: 50 });
    expect(Snm.theta_B_src).toBe('analytic');
    void S;
  });
});