/**
 * Coefficients vs Angle tab — |Γ|, phase(Γ), |τ|, phase(τ) for both polarizations
 * over the sweep grid, with the Brewster and critical angles marked, or the R/T
 * power pair when the selector is switched. Port of the MATLAB tab of the same
 * name (em_angle_sweep).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { cabs } from '../../core/complex';
import { drawPlot } from '../../render/plot';
import { T } from '../../render/theme';
import { fixed } from '../../lib/format';
import { S } from '../../i18n/en';
import { plotMode, sweep } from '../../state/store';
import { useResizeRedraw } from '../../lib/useResizeRedraw';
import { Card, Select } from '../widgets';
import { Rich } from '../Rich';

export function SweepTab(): JSX.Element {
  const C = sweep.value;
  const mode = plotMode.value;
  const r0 = useRef<HTMLCanvasElement>(null);
  const r1 = useRef<HTMLCanvasElement>(null);
  const r2 = useRef<HTMLCanvasElement>(null);
  const r3 = useRef<HTMLCanvasElement>(null);
  const [sizeTick, setSizeTick] = useState(0);
  const bump = (): void => setSizeTick((v) => v + 1);
  useResizeRedraw(r0, bump);
  useResizeRedraw(r1, bump);
  useResizeRedraw(r2, bump);
  useResizeRedraw(r3, bump);

  useEffect(() => {
    if (!C) return;
    const th = C.theta_deg;
    const absTauTE = C.TE.tau.map(cabs);
    const absTauTM = C.TM.tau.map(cabs);
    const vB = (x: number, color: string, label: string): { x: number; color: string; label: string }[] =>
      Number.isFinite(x) ? [{ x, color, label }] : [];
    const vThetaC = Number.isFinite(C.theta_c_deg) ? [{ x: C.theta_c_deg, color: T.thetaC, label: S.sweep.atCritical }] : [];

    const plots: Array<{ title: string; ylabel: string; series: Array<{ x: number[]; y: number[]; color: string; label: string }>; vlines: Array<{ x: number; color: string; label?: string }> }> =
      mode === 'coef'
        ? [
            {
              title: `${S.sweep.gamma}(*θ*)`,
              ylabel: '|Γ|',
              series: [
                { x: th, y: C.absGamma_TE, color: T.te, label: 'TE' },
                { x: th, y: C.absGamma_TM, color: T.tm, label: 'TM' },
              ],
              vlines: [...vB(C.theta_B_TE_deg, T.thetaB, `${S.sweep.atBrewster} TE`), ...vThetaC],
            },
            {
              title: `${S.sweep.phaseGamma}`,
              ylabel: 'deg',
              series: [
                { x: th, y: C.phaseGamma_TE_deg, color: T.te, label: 'TE' },
                { x: th, y: C.phaseGamma_TM_deg, color: T.tm, label: 'TM' },
              ],
              vlines: [],
            },
            {
              title: '|*τ*|(*θ*)',
              ylabel: '|τ|',
              series: [
                { x: th, y: absTauTE, color: T.te, label: 'TE' },
                { x: th, y: absTauTM, color: T.tm, label: 'TM' },
              ],
              vlines: [],
            },
            {
              title: `${S.sweep.phaseTau}`,
              ylabel: 'deg',
              series: [
                { x: th, y: C.STE.phasetau_deg, color: T.te, label: 'TE' },
                { x: th, y: C.STM.phasetau_deg, color: T.tm, label: 'TM' },
              ],
              vlines: [],
            },
          ]
        : [
            {
              title: `${S.sweep.powerR}(*θ*)`,
              ylabel: 'R',
              series: [
                { x: th, y: C.TE.R, color: T.te, label: 'TE' },
                { x: th, y: C.TM.R, color: T.tm, label: 'TM' },
              ],
              vlines: [...vThetaC, ...vB(C.theta_B_TE_deg, T.thetaB, `${S.sweep.atBrewster} TE`)],
            },
            {
              title: `${S.sweep.powerT}(*θ*)`,
              ylabel: 'T',
              series: [
                { x: th, y: C.TE.T, color: T.te, label: 'TE' },
                { x: th, y: C.TM.T, color: T.tm, label: 'TM' },
              ],
              vlines: [...vThetaC],
            },
          ];

    const refs = [r0, r1, r2, r3];
    for (let i = 0; i < 4; i++) {
      const el = refs[i]!.current;
      const p = plots[i];
      if (!el) continue;
      if (!p) {
        const ctx = el.getContext('2d');
        if (ctx) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, el.width, el.height);
        }
        el.style.visibility = 'hidden';
        continue;
      }
      el.style.visibility = 'visible';
      drawPlot(el, {
        title: p.title,
        xlabel: S.sweep.thetaAxis,
        ylabel: p.ylabel,
        xlim: [0, 90],
        series: p.series.map((s) => ({ ...s, width: 1.5 })),
        vlines: p.vlines,
      });
    }
    // C is a fresh object per invalidation, so identity comparison is enough.
  }, [C, mode, sizeTick]);

  if (!C) {
    return (
      <div class="tab-body">
        <p class="note">{S.status.invalid}</p>
      </div>
    );
  }

  const angles = [
    { label: `${S.sweep.atBrewster} TE`, v: C.theta_B_TE_deg },
    { label: `${S.sweep.atBrewster} TM`, v: C.theta_B_TM_deg },
    { label: S.sweep.atCritical, v: C.theta_c_deg },
  ];

  return (
    <div class="tab-body sweep-tab">
      <div class="row wrap gap-sm">
        <Select
          value={mode}
          ariaLabel={S.sweep.plotMode}
          options={[
            { value: 'coef', label: S.sweep.coef },
            { value: 'power', label: S.sweep.power },
          ]}
          onChange={(v) => (plotMode.value = v as 'coef' | 'power')}
        />
        <span class="hint mono">
          {angles.map((a, i) => (
            <>
              {i > 0 ? '   ·   ' : ''}
              <Rich text={a.label} /> = {Number.isFinite(a.v) ? `${fixed(a.v, 3)}°` : '—'}
            </>
          ))}
        </span>
      </div>
      <div class="grid-2">
        <canvas ref={r0} class="plot" />
        <canvas ref={r1} class="plot" />
        <canvas ref={r2} class="plot" />
        <canvas ref={r3} class="plot" />
      </div>
      <Card title="Sweep">
        <p class="hint">
          {C.theta_deg.length} angles from {C.theta_deg[0]?.toFixed(1)}° to {C.theta_deg[C.theta_deg.length - 1]?.toFixed(1)}°, both
          polarizations recomputed at every point with the same core as the single-angle panels. Regimes: TE {regimeSummary(C.regimeTE)} · TM{' '}
          {regimeSummary(C.regimeTM)}.
        </p>
      </Card>
    </div>
  );
}

function regimeSummary(regimes: string[]): string {
  const uniq = Array.from(new Set(regimes));
  return uniq.map((r) => S.regimes[r as keyof typeof S.regimes] ?? r).join(' → ');
}