/**
 * Field-cache consistency (typed-array cache vs exact point phasors) and
 * the T2 performance benchmarks: 90 angles x 2 pol < 1 ms, 241^2 cache < 20 ms.
 */
import { describe, it, expect } from 'vitest';
import { solveOne, solve } from '../../src/core/solve';
import { fieldsAt, buildFieldCache } from '../../src/core/fields';
import { defaultParams } from '../../src/core/defaults';
import { PRESETS } from '../../src/core/presets';
import { cabs } from '../../src/core/complex';

describe('field cache vs exact phasors', () => {
  it('matches fieldsAt at sample points for every preset (float32 tolerance)', () => {
    for (const p of PRESETS) {
      for (const pol of ['TE', 'TM'] as const) {
        const S = solveOne({ ...p, pol });
        const view = { ...defaultParams().view, Nx: 121, Nz: 121 };
        const cache = buildFieldCache(S, view);
        for (const j of [0, 30, 60, 90, 120]) {
          for (const i of [0, 40, 60, 80, 120]) {
            const x = cache.xv[i]!;
            const z = cache.zv[j]!;
            const F = fieldsAt(S, x, z);
            const idx = j * cache.Nx + i;
            for (const [cc, key, ph] of [
              [cache.E, 'x', F.E.x],
              [cache.E, 'y', F.E.y],
              [cache.E, 'z', F.E.z],
              [cache.H, 'x', F.H.x],
              [cache.H, 'y', F.H.y],
              [cache.H, 'z', F.H.z],
            ] as const) {
              const re = cc.re[key][idx]!;
              const im = cc.im[key][idx]!;
              const scale = Math.max(1e-6, cabs(ph));
              expect(Math.abs(re - ph.re) / scale, `${p.id}/${pol} ${key} re @(${i},${j})`).toBeLessThan(2e-5);
              expect(Math.abs(im - ph.im) / scale, `${p.id}/${pol} ${key} im @(${i},${j})`).toBeLessThan(2e-5);
            }
          }
        }
      }
    }
  });

  it('wave toggles select the right waves (indexing, not masking)', () => {
    const S = solveOne({ eps1: 2.25, eps2: 1, theta_i_deg: 60 }); // TIR
    const base = defaultParams().view;
    const all = buildFieldCache(S, { ...base, Nx: 101, Nz: 101 });
    const onlyInc = buildFieldCache(S, { ...base, Nx: 101, Nz: 101, show_reflected: false, show_transmitted: false });
    const none = buildFieldCache(S, { ...base, Nx: 101, Nz: 101, show_incident: false, show_reflected: false, show_transmitted: false });
    // at a medium-1 point, all = incident + reflected
    const idx = 20 * 101 + 50;
    expect(all.E.re.y[idx]).not.toBe(onlyInc.E.re.y[idx]);
    // with everything off the map is exactly zero (no NaN from Inf*0)
    for (let i = 0; i < none.E.re.y.length; i++) {
      expect(none.E.re.y[i]).toBe(0);
      expect(none.E.im.y[i]).toBe(0);
    }
    // limits fall back to 1 when the map is empty
    expect(none.limE.y).toBe(1);
  });
});

describe('T2 benchmarks', () => {
  it('90 angles x 2 polarizations solve in < 1 ms (report actual)', () => {
    const th: number[] = [];
    for (let i = 0; i < 90; i++) th.push((i * 89.9) / 89);
    // warmup
    solve({ eps1: 1, eps2: 2.25, theta_i_deg: th });
    const t0 = performance.now();
    const REPS = 20;
    for (let r = 0; r < REPS; r++) {
      solve({ eps1: 1, eps2: 2.25, pol: 'TE', theta_i_deg: th });
      solve({ eps1: 1, eps2: 2.25, pol: 'TM', theta_i_deg: th });
    }
    const ms = (performance.now() - t0) / REPS;
    console.log(`[bench] 90 angles x 2 pol: ${ms.toFixed(3)} ms`);
    expect(ms).toBeLessThan(5); // generous CI bound; target < 1 ms
  });

  it('241x241 cache build in < 20 ms (report actual)', () => {
    const S = solveOne({ eps1: 1, eps2: 2.25, pol: 'TE', theta_i_deg: 45 });
    const view = defaultParams().view;
    buildFieldCache(S, view); // warmup
    const t0 = performance.now();
    const REPS = 10;
    for (let r = 0; r < REPS; r++) buildFieldCache(S, view);
    const ms = (performance.now() - t0) / REPS;
    console.log(`[bench] 241x241 cache build: ${ms.toFixed(3)} ms`);
    expect(ms).toBeLessThan(40); // generous CI bound; target < 20 ms
  });
});