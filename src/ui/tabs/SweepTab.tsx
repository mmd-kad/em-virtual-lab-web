/**
 * Coefficients vs Angle tab — |Γ|, phase(Γ), |τ|, phase(τ) for both polarizations
 * over the sweep grid, with Brewster (both polarizations, labelled with values),
 * critical and current-angle markers, a draggable θ cursor, crosshair tooltip,
 * TE/TM compare and legend toggles, per-chart PNG export, and — on a phone —
 * one chart at a time behind a segmented switch (B3, finishing U4e).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { cabs } from '../../core/complex';
import { downloadPng, drawPlot, type PlotArea } from '../../render/plot';
import { T } from '../../render/theme';
import { fixed } from '../../lib/format';
import { S } from '../../i18n/en';
import { params, plotMode, setTheta, sweep } from '../../state/store';
import { useResizeRedraw } from '../../lib/useResizeRedraw';
import { Card, Select, Toggle } from '../widgets';
import { Rich } from '../Rich';

type Pol = 'TE' | 'TM';

interface PlotDef {
  title: string;
  ylabel: string;
  series: Array<{ x: number[]; y: number[]; color: string; label: string }>;
  vlines: Array<{ x: number; color: string; label?: string; dash?: number[] }>;
  ylim?: [number, number];
}

const scalar = (v: number | number[]): number => (Array.isArray(v) ? (v[0] ?? NaN) : v);

export function SweepTab(): JSX.Element {
  const C = sweep.value;
  const mode = plotMode.value;
  const thetaNow = scalar(params.value.theta_i_deg);
  const curPol = params.value.pol as Pol;
  const r0 = useRef<HTMLCanvasElement>(null);
  const r1 = useRef<HTMLCanvasElement>(null);
  const r2 = useRef<HTMLCanvasElement>(null);
  const r3 = useRef<HTMLCanvasElement>(null);
  const refs = [r0, r1, r2, r3];
  const areas = useRef<Array<PlotArea | null>>([null, null, null, null]);
  const dragRef = useRef(false);
  const [sizeTick, setSizeTick] = useState(0);
  const [compare, setCompare] = useState(true);
  const [showTE, setShowTE] = useState(true);
  const [showTM, setShowTM] = useState(true);
  const [chartIdx, setChartIdx] = useState(0);
  const [hover, setHover] = useState<{ idx: number; th: number } | null>(null);
  const bump = (): void => setSizeTick((v) => v + 1);
  useResizeRedraw(r0, bump);
  useResizeRedraw(r1, bump);
  useResizeRedraw(r2, bump);
  useResizeRedraw(r3, bump);

  const chartLabels =
    mode === 'coef'
      ? [S.sweep.chartAbsGamma, S.sweep.chartPhaseGamma, S.sweep.chartAbsTau, S.sweep.chartPhaseTau]
      : [S.sweep.chartR, S.sweep.chartT];
  const plotsLen = chartLabels.length;
  const selected = Math.min(chartIdx, plotsLen - 1);

  useEffect(() => {
    if (!C) return;
    const th = C.theta_deg;
    const absTauTE = C.TE.tau.map(cabs);
    const absTauTM = C.TM.tau.map(cabs);
    const vB = (x: number, color: string, label: string, dash: number[]): PlotDef['vlines'] =>
      Number.isFinite(x) ? [{ x, color, label, dash }] : [];
    const brewsterTE = (): PlotDef['vlines'] =>
      vB(scalar(C.theta_B_TE_deg), T.thetaB, `${S.sweep.atBrewster} TE ${fixed(scalar(C.theta_B_TE_deg), 1)}°`, [6, 3]);
    const brewsterTM = (): PlotDef['vlines'] =>
      vB(scalar(C.theta_B_TM_deg), T.tm, `${S.sweep.atBrewster} TM ${fixed(scalar(C.theta_B_TM_deg), 1)}°`, [2, 2]);
    const vThetaC: PlotDef['vlines'] = Number.isFinite(scalar(C.theta_c_deg))
      ? [{ x: scalar(C.theta_c_deg), color: T.thetaC, label: `${S.sweep.atCritical} ${fixed(scalar(C.theta_c_deg), 1)}°` }]
      : [];
    const vTheta: PlotDef['vlines'] = [{ x: thetaNow, color: T.accent, label: '*θ*_{i}', dash: [] }];
    const withTheta = (v: PlotDef['vlines']): PlotDef['vlines'] => [...v, ...vTheta];

    const plots: PlotDef[] =
      mode === 'coef'
        ? [
            {
              title: `${S.sweep.gamma}(*θ*)`,
              ylabel: '|Γ|',
              series: [
                { x: th, y: C.absGamma_TE, color: T.te, label: 'TE' },
                { x: th, y: C.absGamma_TM, color: T.tm, label: 'TM' },
              ],
              vlines: withTheta([...brewsterTE(), ...brewsterTM(), ...vThetaC]),
            },
            {
              title: `${S.sweep.phaseGamma}`,
              ylabel: 'deg',
              ylim: [-195, 195],
              series: [
                { x: th, y: C.phaseGamma_TE_deg, color: T.te, label: 'TE' },
                { x: th, y: C.phaseGamma_TM_deg, color: T.tm, label: 'TM' },
              ],
              vlines: withTheta([...brewsterTE(), ...brewsterTM(), ...vThetaC]),
            },
            {
              title: '|*τ*|(*θ*)',
              ylabel: '|τ|',
              series: [
                { x: th, y: absTauTE, color: T.te, label: 'TE' },
                { x: th, y: absTauTM, color: T.tm, label: 'TM' },
              ],
              vlines: withTheta([...brewsterTE(), ...brewsterTM(), ...vThetaC]),
            },
            {
              title: `${S.sweep.phaseTau}`,
              ylabel: 'deg',
              ylim: [-195, 195],
              series: [
                { x: th, y: C.STE.phasetau_deg, color: T.te, label: 'TE' },
                { x: th, y: C.STM.phasetau_deg, color: T.tm, label: 'TM' },
              ],
              vlines: withTheta([...brewsterTE(), ...brewsterTM(), ...vThetaC]),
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
              vlines: withTheta([...brewsterTE(), ...brewsterTM(), ...vThetaC]),
            },
            {
              title: `${S.sweep.powerT}(*θ*)`,
              ylabel: 'T',
              series: [
                { x: th, y: C.TE.T, color: T.te, label: 'TE' },
                { x: th, y: C.TM.T, color: T.tm, label: 'TM' },
              ],
              vlines: withTheta([...brewsterTE(), ...brewsterTM(), ...vThetaC]),
            },
          ];

    const visible = (label: string): boolean =>
      label === 'TE' ? showTE && (compare || curPol === 'TE') : showTM && (compare || curPol === 'TM');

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
      areas.current[i] = drawPlot(el, {
        title: p.title,
        xlabel: S.sweep.thetaAxis,
        ylabel: p.ylabel,
        xlim: [0, 90],
        ylim: p.ylim,
        series: p.series.filter((s) => visible(s.label)).map((s) => ({ ...s, width: 1.8, label: undefined })),
        vlines: p.vlines,
        crosshairX: hover?.th,
      });
    }
    // C is a fresh object per invalidation, so identity comparison is enough.
  }, [C, mode, sizeTick, compare, showTE, showTM, curPol, thetaNow, hover?.th]);

  if (!C) {
    return (
      <div class="tab-body">
        <p class="note">{S.status.invalid}</p>
      </div>
    );
  }

  const angles = [
    { label: `${S.sweep.atBrewster} TE`, v: scalar(C.theta_B_TE_deg) },
    { label: `${S.sweep.atBrewster} TM`, v: scalar(C.theta_B_TM_deg) },
    { label: S.sweep.atCritical, v: scalar(C.theta_c_deg) },
  ];

  const thetaAt = (e: PointerEvent, idx: number): number | null => {
    const area = areas.current[idx];
    if (!area) return null;
    const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    const v = area.x0 + ((px - area.l) / area.pw) * (area.x1 - area.x0);
    return Math.min(89.9, Math.max(0, v));
  };

  const onDown = (idx: number) => (e: PointerEvent): void => {
    (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
    dragRef.current = true;
    const th = thetaAt(e, idx);
    if (th !== null) setTheta(th);
  };
  const onMove = (idx: number) => (e: PointerEvent): void => {
    const th = thetaAt(e, idx);
    if (th === null) return;
    if (dragRef.current) setTheta(th);
    else setHover({ idx, th });
  };
  const onUp = (): void => {
    dragRef.current = false;
  };

  const nearestIdx = (th: number): number => {
    let best = 0;
    let bd = Infinity;
    C.theta_deg.forEach((v, i) => {
      const d = Math.abs(v - th);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };

  // m5: the cursor tooltip belongs to the pointer position, not to θ. When θ
  // changes from the controls (or the keyboard) the stale read-out would keep
  // quoting the old angle, so drop it here.
  useEffect(() => {
    setHover(null);
  }, [thetaNow]);

  const ni = nearestIdx(thetaNow);
  const hoverNi = hover ? nearestIdx(hover.th) : -1;

  const valuesTable = (at: number): Array<[string, string]> => [
    ['|Γ| TE', fixed(C.absGamma_TE[at] ?? NaN, 4)],
    ['|Γ| TM', fixed(C.absGamma_TM[at] ?? NaN, 4)],
    ['|τ| TE', fixed(cabs(C.TE.tau[at]!), 4)],
    ['|τ| TM', fixed(cabs(C.TM.tau[at]!), 4)],
    ['R TE', fixed(C.TE.R[at] ?? NaN, 4)],
    ['R TM', fixed(C.TM.R[at] ?? NaN, 4)],
    ['T TE', fixed(C.TE.T[at] ?? NaN, 4)],
    ['T TM', fixed(C.TM.T[at] ?? NaN, 4)],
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
        <Toggle label={S.sweep.compare} checked={compare} onChange={setCompare} />
        <button type="button" class={`legend-toggle ${showTE ? 'is-on' : ''}`} aria-pressed={showTE} onClick={() => setShowTE(!showTE)}>
          <span class="legend-dot" style={{ background: T.te }} aria-hidden="true" />
          TE
        </button>
        <button type="button" class={`legend-toggle ${showTM ? 'is-on' : ''}`} aria-pressed={showTM} onClick={() => setShowTM(!showTM)}>
          <span class="legend-dot" style={{ background: T.tm }} aria-hidden="true" />
          TM
        </button>
        <span class="hint mono">
          {angles.map((a, i) => (
            <>
              {i > 0 ? '   ·   ' : ''}
              <Rich text={a.label} /> = {Number.isFinite(a.v) ? `${fixed(a.v, 3)}°` : '—'}
            </>
          ))}
        </span>
      </div>

      <div class="segmented sweep-switch" role="group" aria-label={S.sweep.plotMode}>
        {chartLabels.map((label, i) => (
          <button key={label} type="button" aria-pressed={i === selected} class={i === selected ? 'is-active' : ''} onClick={() => setChartIdx(i)}>
            {label}
          </button>
        ))}
      </div>

      <div class="grid-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} class={`sweep-chart ${i === selected ? 'is-selected' : ''}`} data-chart={i}>
            <div class="chart-wrap">
              <canvas
                ref={refs[i]}
                class="plot"
                role="img"
                aria-label={`${chartLabels[i] ?? ''} chart, ${S0polLabel(curPol)}, θ 0 to 90 degrees`}
                onPointerDown={onDown(i)}
                onPointerMove={onMove(i)}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onPointerLeave={() => {
                  if (!dragRef.current) setHover(null);
                }}
              />
              {hover && hover.idx === i && hoverNi >= 0 ? (
                <div class="chart-tip mono" role="status">
                  θ = {fixed(hover.th, 1)}° · |Γ| TE {fixed(C.absGamma_TE[hoverNi] ?? NaN, 3)} · TM {fixed(C.absGamma_TM[hoverNi] ?? NaN, 3)} · R TE{' '}
                  {fixed(C.TE.R[hoverNi] ?? NaN, 3)}
                </div>
              ) : null}
            </div>
            {i < plotsLen ? (
              <button
                type="button"
                class="btn ghost"
                data-testid={`sweep-png-${i}`}
                onClick={() => refs[i]!.current && downloadPng(refs[i]!.current!, `sweep-${chartLabels[i]}.png`)}
              >
                {S.sweep.downloadPng}
              </button>
            ) : null}
          </div>
        ))}
      </div>

      <details data-testid="sweep-values">
        <summary>
          {S.sweep.valuesAtTheta} ({fixed(thetaNow, 1)}°)
        </summary>
        <div class="table-scroll" tabIndex={0} role="region" aria-label={S.a11y.tableRegion}>
          <table class="table">
            <tbody>
              {valuesTable(ni).map(([k, v]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td class="mono">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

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

function S0polLabel(pol: Pol): string {
  return pol === 'TE' ? 'TE' : 'TM';
}

function regimeSummary(regimes: string[]): string {
  const uniq = Array.from(new Set(regimes));
  return uniq.map((r) => S.regimes[r as keyof typeof S.regimes] ?? r).join(' → ');
}
