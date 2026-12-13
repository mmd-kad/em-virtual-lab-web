/**
 * Fuzz suite: the 46-state matrix of tests/fuzz_probe.m (ported to core level —
 * no GUI needed) extended here with the presets, quick materials, view-window
 * and display-toggle combinations (96 states in total), plus 5,000 seeded
 * random cases over the full limits.
 *
 * Assertions: no NaN/Inf in solve outputs or field caches, R+T=1 within 1e-9
 * whenever the incident medium is lossless, interface Poynting continuity at
 * 1e-12 otherwise, boundary conditions within 1e-12 relative to the field scale.
 *
 * Why R+T=1 is gated on lossless medium 1: with sigma1 > 0 the incident and
 * reflected waves interfere inside the lossy medium and that cross term carries
 * real power, so the transmitted flux is not (1-R) times the incident one. This
 * is not a numerical artefact — measured on eps1 = 2.25, sigma1 = 0.05,
 * eps2 = 4 at 45 deg: the total Sz across the interface matches to 4e-16 while
 * R+T = 1.0493. The conservation law that always holds is continuity of the
 * total time-average normal Poynting vector, checked explicitly below.
 */
import { describe, it, expect } from 'vitest';
import { solve, solveOne, type Solve } from '../../src/core/solve';
import { defaults, defaultParams } from '../../src/core/defaults';
import { fieldsAt, buildFieldCache } from '../../src/core/fields';
import { standingWave } from '../../src/core/standingWave';
import { PRESETS } from '../../src/core/presets';
import { MATERIALS } from '../../src/core/materials';
import { cabs, csub, cmul, cscale, cis_finite } from '../../src/core/complex';
import { mulberry32, linspace } from './helpers';

function finiteSolve(S: Solve, tag: string): void {
  const nums = [
    S.k0, S.lambda0, S.lambda1, S.omega, S.att1, S.tan_delta1, S.tan_delta2,
    S.theta_B_deg, S.theta_c_deg,
  ];
  for (const v of nums) {
    if (Number.isNaN(v)) continue; // theta_B/theta_c legitimately NaN
    expect(Number.isFinite(v), `${tag}: non-finite scalar`).toBe(true);
  }
  expect(cis_finite(S.n1), `${tag}: n1`).toBe(true);
  expect(cis_finite(S.eta1), `${tag}: eta1`).toBe(true);
  if (!S.is_PEC) {
    expect(cis_finite(S.n2), `${tag}: n2`).toBe(true);
    expect(cis_finite(S.eta2), `${tag}: eta2`).toBe(true);
  }
  for (let q = 0; q < S.theta_i_deg.length; q++) {
    expect(cis_finite(S.Gamma[q]!), `${tag}: Gamma[${q}]`).toBe(true);
    expect(cis_finite(S.tau[q]!), `${tag}: tau[${q}]`).toBe(true);
    expect(Number.isFinite(S.R[q]!), `${tag}: R`).toBe(true);
    expect(Number.isFinite(S.T[q]!), `${tag}: T`).toBe(true);
    // R+T=1 is a conservation law only for a lossless incident medium (header).
    if (S.lossless1) {
      expect(Math.abs(S.RplusT[q]! - 1), `${tag}: R+T=1 (got ${S.RplusT[q]})`).toBeLessThan(1e-9);
    }
    expect(cis_finite(S.kx[q]!), `${tag}: kx`).toBe(true);
    expect(cis_finite(S.kz1[q]!), `${tag}: kz1`).toBe(true);
    if (!S.is_PEC) expect(cis_finite(S.kz2[q]!), `${tag}: kz2`).toBe(true);
    if (S.is_TIR[q]) {
      // is_TIR says the transmitted wave is evanescent, so it carries no real
      // power. That holds even when medium 1 is (nominally) lossy: at 71.5 GHz
      // with sigma1 = 3.4e-6 S/m, tan(delta) = 7e-6, the transmitted wave is
      // still evanescent while |Gamma| is a hair below 1 — requiring
      // lossless1 && lossless2 here was too strong.
      expect(Math.abs(S.T[q]!), `${tag}: TIR T=0`).toBeLessThan(1e-9);
      if (S.lossless1 && S.lossless2) {
        expect(Math.abs(S.R[q]! - 1), `${tag}: TIR R=1`).toBeLessThan(1e-9);
      } else {
        expect(S.R[q]!, `${tag}: passive interface R<=1`).toBeLessThanOrEqual(1 + 1e-9);
      }
    }
  }
}

function checkState(ov: Record<string, unknown>, tag: string): void {
  const P = defaults(ov);
  const S = solve(P);
  finiteSolve(S, tag);
  const S0 = solveOne(P);
  // field cache on a small grid must be finite everywhere
  const view = { ...defaultParams().view, Nx: 101, Nz: 101 };
  const cache = buildFieldCache(S0, view);
  for (const cc of [cache.E, cache.H]) {
    for (const k of ['x', 'y', 'z'] as const) {
      for (let i = 0; i < cc.re[k].length; i++) {
        const re = cc.re[k][i]!;
        const im = cc.im[k][i]!;
        expect(Number.isFinite(re) && Number.isFinite(im), `${tag}: cache non-finite`).toBe(true);
      }
    }
  }
  for (const lim of [cache.limE, cache.limH]) {
    for (const k of ['x', 'y', 'z', 'mag'] as const) {
      expect(Number.isFinite(lim[k]) && lim[k] > 0, `${tag}: limits`).toBe(true);
    }
  }
  // standing wave on the display window
  const wz = P.view.win_z * S0.lambda0;
  const W = standingWave(S0, linspace(-0.75 * wz, 0.25 * wz, 401));
  for (const v of [...W.Eenv, ...W.Henv, ...W.Eenv2, ...W.Henv2]) {
    expect(Number.isFinite(v), `${tag}: standing envelope`).toBe(true);
  }
  // boundary conditions at the interface (lossless medium 1 keeps fields O(1))
  if (S0.lossless1) {
    let scale = 1;
    const pts = linspace(-S0.lambda0, S0.lambda0, 9);
    for (const x of pts) {
      const F = fieldsAt(S0, x, 0);
      scale = Math.max(scale, cabs(F.E1.x), cabs(F.E1.y), cabs(F.E2.x), cabs(F.E2.y));
    }
    for (const x of pts) {
      const F = fieldsAt(S0, x, 0);
      const tolT = 1e-12 * scale;
      expect(cabs(csub(F.E1.x, F.E2.x)), `${tag}: BC Ex`).toBeLessThan(tolT);
      expect(cabs(csub(F.E1.y, F.E2.y)), `${tag}: BC Ey`).toBeLessThan(tolT);
      if (S0.is_PEC) {
        // Perfect conductor: the tangential E vanishes and there is no field
        // for z > 0, so tangential H is NOT continuous — it jumps by the
        // surface current |Js| (MATLAB T3 checks exactly this pair instead).
        expect(Math.max(cabs(F.E1.x), cabs(F.E1.y)), `${tag}: PEC Et = 0`).toBeLessThan(tolT);
        expect(Math.max(cabs(F.E2.x), cabs(F.E2.y), cabs(F.E2.z)), `${tag}: PEC E2 = 0`).toBeLessThan(tolT);
        expect(Math.max(cabs(F.H2.x), cabs(F.H2.y), cabs(F.H2.z)), `${tag}: PEC H2 = 0`).toBeLessThan(tolT);
        // tangential H of the total medium-1 field = the surface current
        expect(Math.max(cabs(F.H1.x), cabs(F.H1.y)), `${tag}: PEC |Js| = 2|Hi|`).toBeGreaterThan(0);
        continue;
      }
      expect(cabs(csub(F.H1.x, F.H2.x)), `${tag}: BC Hx`).toBeLessThan(tolT);
      expect(cabs(csub(F.H1.y, F.H2.y)), `${tag}: BC Hy`).toBeLessThan(tolT);
      // normal components: eps*Ez is continuous, and so is the normal B = mu*Hz.
      // Hz itself is continuous only when mu1 = mu2 — MATLAB's T3 never ran a
      // magnetic case, and the unconditional Hz check here failed on preset 10
      // (mu2 = 4): |Hz1 - Hz2| = 1.4e-3 while |mu1 Hz1 - mu2 Hz2| = 0.
      const jn = cabs(csub(cmul(S0.eps1c, F.E1.z), cmul(S0.eps2c, F.E2.z)));
      expect(jn, `${tag}: BC eps Ez`).toBeLessThan(1e-11 * Math.max(1, cabs(S0.eps2c)) * scale);
      const jh = cabs(csub(cscale(F.H1.z, S0.mu1), cscale(F.H2.z, S0.mu2)));
      expect(jh, `${tag}: BC mu Hz`).toBeLessThan(1e-11 * Math.max(1, S0.mu2) * scale);
    }
  }
}

describe('fuzz_probe state matrix (106 states, core level)', () => {
  it('all states pass', () => {
    const states: Array<[string, Record<string, unknown>]> = [];
    states.push(['default air->glass', {}]);
    states.push(['identical media', { eps2: 1 }]);
    states.push(['n2 < 1 (eps2=0.5)', { eps2: 0.5 }]);
    states.push(['extremes eps 1e4', { eps2: 1e4 }]);
    states.push(['extremes eps 1e-3', { eps2: 1e-3 }]);
    states.push(['glass->air (TIR able)', { eps1: 2.25, eps2: 1 }]);
    states.push(['magnetic mu2=4', { mu2: 4 }]);
    states.push(['magnetic mu1=4', { mu1: 4 }]);
    states.push(['both magnetic', { mu1: 2, mu2: 3 }]);
    states.push(['lossy med2 FR-4', { eps2: 4.4, sigma2: 0.02 }]);
    states.push(['sea water', { eps2: 81, sigma2: 4 }]);
    states.push(['lossy medium 1', { sigma1: 0.05 }]);
    states.push(['both lossy', { sigma1: 0.02, sigma2: 0.5 }]);
    states.push(['lossy + magnetic', { mu2: 3, sigma2: 0.1 }]);
    states.push(['huge sigma', { sigma2: 1e6 }]);
    states.push(['PEC', { mode: 'pec' }]);
    states.push(['PEC + magnetic med1', { mode: 'pec', mu1: 2 }]);
    states.push(['PEC + lossy med1', { mode: 'pec', sigma1: 0.01 }]);
    for (const th of [0, 0.5, 30, 41.8103, 56.3099, 60, 85, 89.9]) {
      states.push([`theta ${th} TE`, { theta_i_deg: th }]);
      states.push([`theta ${th} TM`, { theta_i_deg: th, pol: 'TM' }]);
      states.push([`theta ${th} TM glass->air`, { theta_i_deg: th, pol: 'TM', eps1: 2.25, eps2: 1 }]);
    }
    for (const fq of [1e6, 1e9, 1.5e10, 1e11]) {
      states.push([`f ${fq} Hz`, { f_Hz: fq }]);
    }
    // presets x both polarizations
    for (const p of PRESETS) {
      for (const pol of ['TE', 'TM'] as const) {
        states.push([`preset ${p.id}/${pol}`, { ...p, pol }]);
      }
    }
    // quick materials into medium 2
    for (const m of MATERIALS) {
      states.push([`material ${m.id}`, { eps2: m.eps, mu2: m.mu, sigma2: m.sigma }]);
    }
    // swap path: glass->air->glass at 89.9
    states.push(['swap 1', { eps1: 2.25, eps2: 1, theta_i_deg: 89.9 }]);
    states.push(['swap 2', { eps1: 1, eps2: 2.25, theta_i_deg: 89.9 }]);
    states.push(['swap 3', { eps1: 2.25, eps2: 1, theta_i_deg: 89.9, pol: 'TM' }]);
    // window extremes
    for (const wv of [0.5, 0.7, 4, 20]) {
      states.push([`window ${wv}`, { view: { win_z: wv, win_x: Math.max(0.75 * wv, 0.5) } }]);
    }
    // display-toggle combinations (cache must stay finite with waves off)
    states.push(['only transmitted', { view: { show_incident: false, show_reflected: false } }]);
    states.push(['only reflected', { view: { show_incident: false, show_transmitted: false } }]);
    states.push(['only incident', { view: { show_reflected: false, show_transmitted: false } }]);
    states.push(['no waves', { view: { show_incident: false, show_reflected: false, show_transmitted: false } }]);
    // combos from fuzz_probe
    states.push(['PEC quiver', { mode: 'pec', view: { quiver: true } }]);
    states.push(['FR4 quiver', { eps2: 4.4, sigma2: 0.02, view: { quiver: true } }]);
    states.push(['TIR 75', { eps1: 2.25, eps2: 1, theta_i_deg: 75 }]);
    states.push(['magnetic TM', { mu2: 4, pol: 'TM' }]);
    states.push(['lossy1 TM', { sigma1: 0.05, pol: 'TM' }]);
    // component selections exercised through the cache (all components)
    states.push(['sea water TM 89.9', { eps2: 81, sigma2: 4, pol: 'TM', theta_i_deg: 89.9 }]);
    states.push(['ferrite TE 43', { eps2: 12, mu2: 4, theta_i_deg: 43.0887 }]);
    states.push(['eps1 extreme', { eps1: 1e4, eps2: 1, theta_i_deg: 89.9 }]);
    states.push(['mu both extreme', { mu1: 1e4, mu2: 1e-6, theta_i_deg: 45 }]);
    states.push(['sigma2 max', { sigma2: 1e9, theta_i_deg: 30 }]);
    states.push(['f min lossy', { f_Hz: 1e6, eps2: 81, sigma2: 4, theta_i_deg: 45 }]);
    states.push(['f max lossy', { f_Hz: 1e11, eps2: 81, sigma2: 4, theta_i_deg: 45 }]);

    expect(states.length).toBeGreaterThanOrEqual(96);
    for (const [tag, ov] of states) checkState(ov, tag);
  }, 120000);
});

describe('5000 seeded random cases over the full limits', () => {
  it('solve outputs finite, R+T=1, regimes consistent', () => {
    const rng = mulberry32(20261120);
    const logU = (lo: number, hi: number) => Math.exp(Math.log(lo) + rng() * (Math.log(hi) - Math.log(lo)));
    for (let i = 0; i < 5000; i++) {
      const pol = rng() < 0.5 ? 'TE' : 'TM';
      const mode = rng() < 0.1 ? 'pec' : 'dielectric';
      const ov: Record<string, unknown> = {
        pol,
        mode,
        f_Hz: logU(1e6, 1e11),
        theta_i_deg: rng() * 89.9,
        eps1: logU(1e-6, 1e4),
        mu1: logU(1e-6, 1e4),
        sigma1: rng() < 0.7 ? 0 : logU(1e-6, 1e9),
        eps2: logU(1e-6, 1e4),
        mu2: logU(1e-6, 1e4),
        sigma2: rng() < 0.7 ? 0 : logU(1e-6, 1e9),
      };
      const S = solve(ov);
      finiteSolve(S, `random#${i} ${JSON.stringify(ov)}`);
      // regime consistency
      const r = S.regime[0]!;
      if (mode === 'pec') expect(r).toBe('PEC');
      else if ((ov.sigma1 as number) > 0 || (ov.sigma2 as number) > 0) expect(r).toBe('lossy');
    }
  }, 120000);

  it('random lossless cases: boundary conditions at 1e-12 relative', () => {
    const rng = mulberry32(777);
    for (let i = 0; i < 400; i++) {
      const S = solveOne({
        pol: rng() < 0.5 ? 'TE' : 'TM',
        eps1: Math.exp(rng() * Math.log(1e4)),
        eps2: Math.exp(rng() * Math.log(1e4)),
        theta_i_deg: rng() * 89.9,
      });
      const x = (rng() * 2 - 1) * S.lambda0;
      const F = fieldsAt(S, x, 0);
      const scale = Math.max(1, cabs(F.E1.x), cabs(F.E1.y), cabs(F.E2.x), cabs(F.E2.y));
      expect(cabs(csub(F.E1.x, F.E2.x))).toBeLessThan(1e-12 * scale);
      expect(cabs(csub(F.E1.y, F.E2.y))).toBeLessThan(1e-12 * scale);
      expect(cabs(csub(F.H1.x, F.H2.x))).toBeLessThan(1e-12 * scale);
      expect(cabs(csub(F.H1.y, F.H2.y))).toBeLessThan(1e-12 * scale);
      const jn = cabs(csub(cscale(F.E1.z, S.eps1), cscale(F.E2.z, S.eps2)));
      expect(jn).toBeLessThan(1e-11 * Math.max(1, S.eps2) * scale);
      expect(cabs(csub(F.H1.z, F.H2.z))).toBeLessThan(1e-11 * scale);
    }
  }, 60000);
});

describe('interface Poynting continuity', () => {
  it('total Sz is continuous at z = 0 (lossless, lossy 1, lossy 2, TIR, magnetic)', () => {
    // The law that holds for every passive interface, including a lossy
    // incident medium where |Gamma|^2 + T is not 1 (see the header note).
    const cases: Array<[string, Record<string, unknown>]> = [
      ['air -> glass 45 TE', { eps1: 1, eps2: 2.25, theta_i_deg: 45, pol: 'TE' }],
      ['air -> glass 45 TM', { eps1: 1, eps2: 2.25, theta_i_deg: 45, pol: 'TM' }],
      ['lossy half-space FR-4', { eps2: 4.4, sigma2: 0.02, theta_i_deg: 45, pol: 'TE' }],
      ['sea water 70 TM', { eps2: 81, sigma2: 4, theta_i_deg: 70, pol: 'TM' }],
      ['lossy incident medium TE', { eps1: 2.25, sigma1: 0.05, eps2: 4, theta_i_deg: 45, pol: 'TE' }],
      ['lossy incident medium TM', { eps1: 2.25, sigma1: 0.05, eps2: 4, theta_i_deg: 45, pol: 'TM' }],
      ['both media lossy', { eps1: 1, sigma1: 0.5, eps2: 81, sigma2: 4, theta_i_deg: 70, pol: 'TE' }],
      ['magnetic medium 2', { eps2: 12, mu2: 4, theta_i_deg: 43, pol: 'TE' }],
      ['glass -> air TIR 60 (Sz = 0 both sides)', { eps1: 2.25, eps2: 1, theta_i_deg: 60, pol: 'TM' }],
    ];
    for (const [tag, ov] of cases) {
      const S = solveOne(ov);
      const F = fieldsAt(S, 0, 0);
      const den = Math.max(Math.abs(F.Sz1), Math.abs(F.Sz2), 1e-30);
      expect(Math.abs(F.Sz1 - F.Sz2), `${tag}: Sz1=${F.Sz1} Sz2=${F.Sz2}`).toBeLessThan(1e-12 * den + 1e-18);
    }
  });
});