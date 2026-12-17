/**
 * Standing Wave tab — |E| and η|H| envelopes along z at x = 0 with the analytic
 * node/antinode positions, the instantaneous curve at the current phase, the
 * transmitted evanescent/decaying envelope on the z > 0 side, and the numeric
 * table of extrema. Port of the MATLAB tab of the same name.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { downloadPng, drawPlot, type PlotArea } from '../../render/plot';
import { fieldsAt } from '../../core/fields';
import { T } from '../../render/theme';
import { cxTxt, eng, fixed, g6, phaseTxt } from '../../lib/format';
import { S } from '../../i18n/en';
import { anim, emitPhase, params, phaseDegrees, playing, redrawTick, single, speed, standing } from '../../state/store';
import { useMedia } from '../../lib/useMedia';
import { useResizeRedraw } from '../../lib/useResizeRedraw';
import { Card } from '../widgets';
import { Rich } from '../Rich';

interface Row {
  type: string;
  z: number;
  zn: number;
  field: string;
}

function envelopeAt(z: number[], env: number[], at: number): number {
  if (z.length === 0) return NaN;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < z.length; i++) {
    const d = Math.abs(z[i]! - at);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return env[best] ?? NaN;
}

export function StandingTab(): JSX.Element {
  const W = standing.value;
  const S0 = single.value;
  const P = params.value;
  const eRef = useRef<HTMLCanvasElement>(null);
  const hRef = useRef<HTMLCanvasElement>(null);
  const tick = redrawTick.value;
  const [sizeTick, setSizeTick] = useState(0);
  const [hover, setHover] = useState<{ x: number } | null>(null);
  const [phaseTick, setPhaseTick] = useState(0);
  const isPlaying = playing.value;
  const compact = useMedia('(max-width: 599px)');
  const areaE = useRef<PlotArea | null>(null);
  const areaH = useRef<PlotArea | null>(null);
  const instRef = useRef<{ instE: number[]; instH: number[]; envE: number[]; envH: number[] }>({ instE: [], instH: [], envE: [], envH: [] });

  // While playing, advance the shared clock here too (the Animation tab is
  // unmounted): φ advances every frame so the curve breathes smoothly (B-17).
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number): void => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      anim.phase = (anim.phase + (speed.value * 2 * Math.PI * dt) / 3) % (2 * Math.PI);
      emitPhase(phaseDegrees());
      setPhaseTick((v) => v + 1);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  const thetaAt = (e: PointerEvent, area: PlotArea | null): number | null => {
    if (!area) return null;
    const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    const v = area.x0 + ((px - area.l) / area.pw) * (area.x1 - area.x0);
    return Math.min(area.x1, Math.max(area.x0, v));
  };
  const onHover = (area: PlotArea | null) => (e: PointerEvent): void => {
    const v = thetaAt(e, area);
    setHover(v === null ? null : { x: v });
  };
  useResizeRedraw(eRef, () => setSizeTick((v) => v + 1));
  useResizeRedraw(hRef, () => setSizeTick((v) => v + 1));

  useEffect(() => {
    if (!W || !S0) return;
    const phi = anim.phase;
    const lambda1 = S0.lambda1;
    const zn = W.z.map((z) => z / lambda1);
    const eta1Abs = Math.hypot(S0.eta1.re, S0.eta1.im) || 1;

    // B-17: instantaneous + envelope come from the SAME phasors as the
    // Animation tab (core/fields.ts, like MATLAB's em_fields). The old code
    // used the relative phasor (1 ± Γ·e^{+2jkz·z}) — dropping the incident
    // propagation factor e^{-jkz·z} leaves the envelope unchanged (lossless)
    // but makes the instantaneous curve a travelling carrier instead of the
    // physical field. fieldsAt branches on z, so one loop covers the whole
    // grid and medium 2 is the true transmitted wave (no analytic
    // continuation of the medium-1 expression).
    const instE: number[] = new Array(W.z.length);
    const instH: number[] = new Array(W.z.length);
    const envE: number[] = new Array(W.z.length);
    const envH: number[] = new Array(W.z.length);
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);
    for (let i = 0; i < W.z.length; i++) {
      const F = fieldsAt(S0, 0, W.z[i]!);
      const pE = S0.pol === 'TE' ? F.E.y : F.E.x; // dominant E phasor
      const pH = S0.pol === 'TE' ? F.H.x : F.H.y; // dominant H phasor [A/m]
      instE[i] = pE.re * cosP - pE.im * sinP; // Re{phasor · e^{jφ}}
      instH[i] = eta1Abs * (pH.re * cosP - pH.im * sinP); // η₁|H| [V/m equiv.]
      envE[i] = Math.hypot(pE.re, pE.im); // envelope = |phasor|, whole grid
      envH[i] = eta1Abs * Math.hypot(pH.re, pH.im);
    }
    instRef.current = { instE, instH, envE, envH };
    const partialWave = Number.isFinite(S0.absGamma) && S0.absGamma < 1 - 1e-9;
    const nodeLabel = partialWave ? 'min' : S.standing.nodeShort;
    const antiLabel = partialWave ? 'max' : S.standing.antinodeShort;
    const markersE = [
      ...W.nodes.E.map((z, i) => ({ x: z / lambda1, y: envelopeAt(W.z, envE, z), color: T.node, shape: 'ring' as const, size: 4.5, label: i === 0 ? nodeLabel : undefined })),
      ...W.antinodes.E.map((z, i) => ({ x: z / lambda1, y: envelopeAt(W.z, envE, z), color: T.antinode, shape: 'circle' as const, size: 3.5, label: i === 0 ? antiLabel : undefined })),
    ];
    const markersH = [
      ...W.nodes.H.map((z, i) => ({ x: z / lambda1, y: envelopeAt(W.z, envH, z), color: T.node, shape: 'ring' as const, size: 4.5, label: i === 0 ? nodeLabel : undefined })),
      ...W.antinodes.H.map((z, i) => ({ x: z / lambda1, y: envelopeAt(W.z, envH, z), color: T.antinode, shape: 'circle' as const, size: 3.5, label: i === 0 ? antiLabel : undefined })),
    ];

    if (eRef.current) {
      areaE.current = drawPlot(eRef.current, {
        title: `Standing wave: dominant *E* (${S0.pol === 'TE' ? '*E*_{y}' : '*E*_{x}'}),  SWR = ${
          Number.isFinite(W.swr) ? fixed(W.swr, 3) : Number.isNaN(W.swr) ? 'n/a (lossy)' : '∞'
        }`,
        xlabel: '*z* / *λ*_{1}',
        ylabel: '*E*  [V/m]',
        series: [
          { x: zn, y: envE, color: T.e, label: S.standing.envelope, width: 2.4 },
          { x: zn, y: envE.map((v) => -v), color: T.e, width: 2.4 },
          { x: zn, y: instE, color: T.accent, label: S.standing.instantaneous, width: 1.6, dash: [5, 3] },
        ],
        vlines: [
          { x: 0, color: T.axis, label: 'z = 0', dash: [2, 3] },
          ...W.nodes.E.map((z) => ({ x: z / lambda1, color: T.node, dash: [3, 3] })),
        ],
        markers: markersE,
        crosshairX: hover?.x,
      });
    }
    if (hRef.current) {
      areaH.current = drawPlot(hRef.current, {
        title: `Standing wave: dominant *H* (${S0.pol === 'TE' ? '*H*_{x}' : '*H*_{y}'}),  *η*_{1}|*H*| envelope`,
        xlabel: '*z* / *λ*_{1}',
        ylabel: '*η*_{1}*H*  [V/m equiv.]',
        series: [
          { x: zn, y: envH, color: T.h, label: S.standing.envelope, width: 2.4 },
          { x: zn, y: envH.map((v) => -v), color: T.h, width: 2.4 },
          { x: zn, y: instH, color: T.accent, label: S.standing.instantaneous, width: 1.6, dash: [5, 3] },
        ],
        vlines: [
          { x: 0, color: T.axis, label: 'z = 0', dash: [2, 3] },
          ...W.nodes.H.map((z) => ({ x: z / lambda1, color: T.node, dash: [3, 3] })),
        ],
        markers: markersH,
        crosshairX: hover?.x,
      });
    }
    // tick is a dependency on purpose: a phase change repaints while paused
  }, [W, S0, tick, sizeTick, phaseTick, hover?.x]);

  if (!W || !S0) {
    return (
      <div class="tab-body">
        <p class="note">{S.status.invalid}</p>
      </div>
    );
  }

  const lambda1 = S0.lambda1;
  // With |Gamma| < 1 the minima are not zero: call them minimum/maximum (item 10).
  const partial = Number.isFinite(S0.absGamma) && S0.absGamma < 1 - 1e-9;
  const eta1AbsR = Math.hypot(S0.eta1.re, S0.eta1.im) || 1;
  const envE0 = instRef.current.envE.length ? instRef.current.envE : W.Eenv;
  const envH0 = instRef.current.envH.length ? instRef.current.envH : W.Henv.map((v) => v * eta1AbsR);
  // M2/m6: the extrema have closed forms. In a lossless medium 1 the envelopes
  // are |cE|·|1 ± Γe^{2jk1z z}| and η₁|cH|·|1 ∓ Γe^{2jk1z z}|, bounded by
  // 1 ∓ |Γ|, so a maximum is exactly 1.20000 (grid sampling read 1.19985) and a
  // near-critical node is exactly 1−|Γ|. H rows stay on the η₁|H| scale of the
  // H chart (V/m equivalent) and every row now carries that scale in its label.
  const gAbs = Math.min(1, Math.abs(S0.absGamma));
  const ampE = S0.pol === 'TE' ? 1 : Math.abs(S0.cos_i);
  const ampHeta = S0.pol === 'TE' ? Math.abs(S0.cos_i) : 1;
  const ROW_LIMIT = 20; // per kind; the window holds ~4-8 of each
  const rows: Row[] = [];
  const analytic = W.nodes_analytic;
  const pushRows = (zs: number[], type: string, value: number): void => {
    for (const z of zs.slice(0, ROW_LIMIT)) rows.push({ type, z, zn: z / lambda1, field: g6(value) });
  };
  if (analytic) {
    pushRows(W.nodes.E, partial ? S.standing.minE : S.standing.nodeE, ampE * (1 - gAbs));
    pushRows(W.antinodes.E, partial ? S.standing.maxE : S.standing.antinodeE, ampE * (1 + gAbs));
    pushRows(W.nodes.H, partial ? S.standing.minHEta : S.standing.nodeHEta, ampHeta * (1 - gAbs));
    pushRows(W.antinodes.H, partial ? S.standing.maxHEta : S.standing.antinodeHEta, ampHeta * (1 + gAbs));
  } else {
    // Lossy medium 1: no analytic node positions, so the numeric extrema stand
    // in (and the card says so) — still the very arrays the charts draw.
    for (const z of W.nodes_num.E.slice(0, ROW_LIMIT)) rows.push({ type: S.standing.minE, z, zn: z / lambda1, field: g6(envelopeAt(W.z, envE0, z)) });
    for (const z of W.antinodes_num.E.slice(0, ROW_LIMIT)) rows.push({ type: S.standing.maxE, z, zn: z / lambda1, field: g6(envelopeAt(W.z, envE0, z)) });
    for (const z of W.nodes_num.H.slice(0, ROW_LIMIT)) rows.push({ type: S.standing.minHEta, z, zn: z / lambda1, field: g6(envelopeAt(W.z, envH0, z)) });
    for (const z of W.antinodes_num.H.slice(0, ROW_LIMIT)) rows.push({ type: S.standing.maxHEta, z, zn: z / lambda1, field: g6(envelopeAt(W.z, envH0, z)) });
  }
  const shown = rows.length;
  const total = (analytic ? W.nodes.E.length + W.antinodes.E.length + W.nodes.H.length + W.antinodes.H.length : shown) || 0;

  const swrTxt = Number.isFinite(W.swr) ? fixed(W.swr, 3) : Number.isNaN(W.swr) ? 'n/a' : '∞';
  const hoverVals = hover
    ? {
        zn: hover.x,
        eEnv: envelopeAt(W.z, envE0, hover.x * lambda1),
        eInst: envelopeAt(W.z, instRef.current.instE, hover.x * lambda1),
        hEnv: envelopeAt(W.z, envH0, hover.x * lambda1),
      }
    : null;

  const chartTip = (which: 'e' | 'h'): JSX.Element | null => {
    if (!hoverVals) return null;
    const line =
      which === 'e'
        ? `${S.standing.envelope} ${g6(hoverVals.eEnv)} · ${S.standing.instantaneous} ${g6(hoverVals.eInst)}`
        : `${S.standing.envelope} ${g6(hoverVals.hEnv)}`;
    return (
      <div class="chart-tip mono" role="status">
        z/λ₁ = {fixed(hoverVals.zn, 3)} · {line}
      </div>
    );
  };

  return (
    <div class="tab-body standing-tab">
      <div class="chart-tools">
        <button type="button" class="btn ghost" data-testid="download-standing-e" onClick={() => eRef.current && downloadPng(eRef.current, 'standing-e.png')}>
          {S.standing.downloadPng} E
        </button>
        <button type="button" class="btn ghost" data-testid="download-standing-h" onClick={() => hRef.current && downloadPng(hRef.current, 'standing-h.png')}>
          {S.standing.downloadPng} H
        </button>
      </div>
      <div class="grid-2">
        <div class="chart-wrap">
          <canvas
            ref={eRef}
            class="plot"
            role="img"
            aria-label={`E standing-wave envelope, SWR ${swrTxt}, ${S0.pol}`}
            onPointerMove={onHover(areaE.current)}
            onPointerLeave={() => setHover(null)}
          />
          {chartTip('e')}
        </div>
        <div class="chart-wrap">
          <canvas
            ref={hRef}
            class="plot"
            role="img"
            aria-label={`H standing-wave envelope, SWR ${swrTxt}, ${S0.pol}`}
            onPointerMove={onHover(areaH.current)}
            onPointerLeave={() => setHover(null)}
          />
          {chartTip('h')}
        </div>
      </div>

      <div class="grid-2">
        <Card title={`${S.standing.extrema}  (${P.view.win_z.toFixed(2)} λ₀ window)`}>
          <details open={!compact} data-testid="extrema-details">
            <summary>{S.standing.extrema}</summary>
            <div class="table-scroll">
          <table class="table">
            <thead>
              <tr>
                <th><Rich text={S.standing.tableType} /></th>
                <th><Rich text={S.standing.tableZ} /></th>
                <th>
                  <Rich text={S.standing.tableZn} />
                </th>
                <th><Rich text={S.standing.tableField} /></th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((r, i) => (
                  <tr key={i}>
                    <td><Rich text={r.type} /></td>
                    <td class="mono">{g6(r.z)}</td>
                    <td class="mono">{fixed(r.zn, 4)}</td>
                    <td class="mono">{r.field}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>{S.standing.noNodes}</td>
                </tr>
              )}
            </tbody>
          </table>
            </div>
            {partial ? <p class="hint"><Rich text={S.standing.partial} /></p> : null}
            <p class="hint"><Rich text={S.standing.hScale} /></p>
            {!analytic ? <p class="hint"><Rich text={S.standing.numericFallback} /></p> : null}
            {total > shown ? (
              <p class="hint">
                <Rich text={S.standing.showingFirst.replace('{n}', String(shown)).replace('{total}', String(total))} />
              </p>
            ) : null}
          </details>
        </Card>

        <Card title={S.standing.notes}>
          <div class="kv mono">
            <div>
              <span>SWR</span>
              <b>
                {Number.isNaN(W.swr)
                  ? 'not defined (medium 1 is lossy)'
                  : Number.isFinite(W.swr)
                    ? fixed(W.swr, 4)
                    : 'Inf (|Γ| = 1)'}
              </b>
            </div>
            <div>
              <span>|Γ|</span>
              <b>{fixed(S0.absGamma, 6)}</b>
            </div>
            <div>
              <span>angle(Γ)</span>
              <b>{phaseTxt(S0.phaseGamma_deg)}</b>
            </div>
            <div>
              <span><Rich text="*k*_{z1}" /></span>
              <b>{cxTxt(W.kz1.re, W.kz1.im)} rad/m</b>
            </div>
            <div>
              <span>λ₁</span>
              <b>{eng(W.lambda1, 'm')}</b>
            </div>
            <div>
              <span>nodes of E</span>
              <b>
                angle(Γ) + 2 <Rich text="*k*_{z1}" /> z = (2m+1)π
              </b>
            </div>
            {S0.is_PEC ? (
              <>
                <div>
                  <span><Rich text="*|J|*_{s}" /></span>
                  <b>{g6(Math.abs(W.Js))} A/m</b>
                </div>
                <div>
                  <span><Rich text="*ρ*_{s}" /></span>
                  <b>{Number.isFinite(W.rho_s) ? `${g6(W.rho_s)} C/m²` : '0 (TE: no normal E)'}</b>
                </div>
              </>
            ) : null}
            {S0.is_TIR ? (
              <div>
                <span>evanescent</span>
                <b>
                  α = {g6(S0.alpha)} Np/m, δ = {eng(S0.delta, 'm')}, v_x = {eng(S0.vx, 'm/s')}
                </b>
              </div>
            ) : null}
            {!W.nodes_analytic ? (
              <div>
                <span>analytic nodes</span>
                <b>unavailable (lossy medium 1) — numeric extrema only</b>
              </div>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}