/**
 * Standing Wave tab — |E| and η|H| envelopes along z at x = 0 with the analytic
 * node/antinode positions, the instantaneous curve at the current phase, the
 * transmitted evanescent/decaying envelope on the z > 0 side, and the numeric
 * table of extrema. Port of the MATLAB tab of the same name.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { downloadPng, drawPlot, type PlotArea } from '../../render/plot';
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
  const instRef = useRef<{ zn: number[]; instE: number[]; instH: number[]; instE2: number[] }>({ zn: [], instE: [], instH: [], instE2: [] });

  // While playing, advance the shared clock here too (the Animation tab is
  // unmounted): the instantaneous curve follows φ at ~10 Hz (M-05/B3).
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const step = (now: number): void => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      acc += dt;
      if (acc >= 0.1) {
        anim.phase = (anim.phase + (speed.value * 2 * Math.PI * acc) / 3) % (2 * Math.PI);
        acc = 0;
        emitPhase(phaseDegrees());
        setPhaseTick((v) => v + 1);
      }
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
    const cosI = S0.cos_i;
    const eta1Abs = Math.hypot(S0.eta1.re, S0.eta1.im) || 1;
    const cE = S0.pol === 'TE' ? 1 : Math.abs(cosI);
    const cH = S0.pol === 'TE' ? Math.abs(cosI) / eta1Abs : 1 / eta1Abs;

    // instantaneous fields: Re((1 ± Gamma w) e^{j phi}), w = exp(2j kz1 z)
    const instE: number[] = new Array(W.z.length);
    const instH: number[] = new Array(W.z.length);
    const kz = W.kz1;
    for (let i = 0; i < W.z.length; i++) {
      const z = W.z[i]!;
      // w = exp(-2 kz.im z) * exp(j 2 kz.re z)
      const mag = Math.exp(-2 * kz.im * z);
      const ang = 2 * kz.re * z;
      const wr = mag * Math.cos(ang);
      const wi = mag * Math.sin(ang);
      // u = 1 + Gamma*w, v = 1 - Gamma*w
      const ur = 1 + (W.GE.re * wr - W.GE.im * wi);
      const ui = W.GE.re * wi + W.GE.im * wr;
      const vr = 1 - (W.GE.re * wr - W.GE.im * wi);
      const vi = -(W.GE.re * wi + W.GE.im * wr);
      instE[i] = cE * (ur * Math.cos(phi) - ui * Math.sin(phi));
      instH[i] = cH * (vr * Math.cos(phi) - vi * Math.sin(phi));
    }

    instRef.current = { zn, instE, instH, instE2: [] };

    // transmitted instantaneous (z > 0): phasor tau * exp(-j kz2 z) x component
    // factor, same Re(u e^-jphi) convention as medium 1 (fields.ts ft)
    const mul = (p: { re: number; im: number }, q: { re: number; im: number }): { re: number; im: number } => ({
      re: p.re * q.re - p.im * q.im,
      im: p.re * q.im + p.im * q.re,
    });
    const divEta2 = (c: { re: number; im: number }): { re: number; im: number } => {
      const d = S0.eta2.re * S0.eta2.re + S0.eta2.im * S0.eta2.im || 1;
      return { re: (c.re * S0.eta2.re + c.im * S0.eta2.im) / d, im: (c.im * S0.eta2.re - c.re * S0.eta2.im) / d };
    };
    const eAmpC = S0.pol === 'TE' ? S0.tau : mul(S0.tau, S0.cos_t);
    const hAmpC = S0.pol === 'TE' ? divEta2(mul(S0.tau, S0.cos_t)) : divEta2(S0.tau);
    const instE2: number[] = new Array(W.z2.length);
    const instH2: number[] = new Array(W.z2.length);
    for (let i = 0; i < W.z2.length; i++) {
      const z = W.z2[i]!;
      const mag = Math.exp(S0.kz2.im * z);
      const ang = -S0.kz2.re * z;
      const ft = { re: mag * Math.cos(ang), im: mag * Math.sin(ang) };
      const pe = mul(eAmpC, ft);
      const ph2 = mul(hAmpC, ft);
      instE2[i] = pe.re * Math.cos(phi) - pe.im * Math.sin(phi);
      instH2[i] = ph2.re * Math.cos(phi) - ph2.im * Math.sin(phi);
    }
    instRef.current.instE2 = instE2;
    const partialWave = Number.isFinite(S0.absGamma) && S0.absGamma < 1 - 1e-9;
    const nodeLabel = partialWave ? 'min' : S.standing.nodeShort;
    const antiLabel = partialWave ? 'max' : S.standing.antinodeShort;
    const markersE = [
      ...W.nodes.E.map((z, i) => ({ x: z / lambda1, y: envelopeAt(W.z, W.Eenv, z), color: T.node, shape: 'ring' as const, size: 4.5, label: i === 0 ? nodeLabel : undefined })),
      ...W.antinodes.E.map((z, i) => ({ x: z / lambda1, y: envelopeAt(W.z, W.Eenv, z), color: T.antinode, shape: 'circle' as const, size: 3.5, label: i === 0 ? antiLabel : undefined })),
    ];
    const markersH = [
      ...W.nodes.H.map((z, i) => ({ x: z / lambda1, y: envelopeAt(W.z, W.Henv, z) * eta1Abs, color: T.node, shape: 'ring' as const, size: 4.5, label: i === 0 ? nodeLabel : undefined })),
      ...W.antinodes.H.map((z, i) => ({ x: z / lambda1, y: envelopeAt(W.z, W.Henv, z) * eta1Abs, color: T.antinode, shape: 'circle' as const, size: 3.5, label: i === 0 ? antiLabel : undefined })),
    ];

    const m1 = W.z.map((z, i) => ({ z, i })).filter((d) => d.z <= 0);
    const zn1 = m1.map((d) => zn[d.i]!);
    const eEnv1 = m1.map((d) => W.Eenv[d.i]!);
    const iE1 = m1.map((d) => instE[d.i]!);
    const hEnv1 = m1.map((d) => W.Henv[d.i]! * eta1Abs);
    const iH1 = m1.map((d) => instH[d.i]! * eta1Abs);

    if (eRef.current) {
      areaE.current = drawPlot(eRef.current, {
        title: `Standing wave: dominant *E* (${S0.pol === 'TE' ? '*E*_{y}' : '*E*_{x}'}),  SWR = ${
          Number.isFinite(W.swr) ? fixed(W.swr, 3) : Number.isNaN(W.swr) ? 'n/a (lossy)' : '∞'
        }`,
        xlabel: '*z* / *λ*_{1}',
        ylabel: '*E*  [V/m]',
        series: [
          { x: zn1, y: eEnv1, color: T.e, label: S.standing.envelope, width: 2.4 },
          { x: zn1, y: eEnv1.map((v) => -v), color: T.e, width: 2.4 },
          { x: zn1, y: iE1, color: T.accent, label: S.standing.instantaneous, width: 1.6, dash: [5, 3] },
          ...(W.z2.length
            ? [
                {
                  x: W.z2.map((z) => z / lambda1),
                  y: W.Eenv2,
                  color: T.muted,
                  label: S.standing.transmitted,
                  dash: [2, 2],
                  width: 1.2,
                },
                { x: W.z2.map((z) => z / lambda1), y: instE2, color: T.accent, dash: [5, 3], width: 1.2 },
                { x: W.z2.map((z) => z / lambda1), y: W.Eenv2.map((v) => -v), color: T.muted, dash: [2, 2], width: 1.2 },
                { x: W.z2.map((z) => z / lambda1), y: instH2.map((v) => v * eta1Abs), color: T.accent, dash: [5, 3], width: 1.2 },
                { x: W.z2.map((z) => z / lambda1), y: W.Henv2.map((v) => -v * eta1Abs), color: T.muted, dash: [2, 2], width: 1.2 },
              ]
            : []),
        ],
        vlines: [{ x: 0, color: T.axis, label: 'z = 0', dash: [2, 3] }],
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
          { x: zn1, y: hEnv1, color: T.h, label: S.standing.envelope, width: 2.4 },
          { x: zn1, y: hEnv1.map((v) => -v), color: T.h, width: 2.4 },
          { x: zn1, y: iH1, color: T.accent, label: S.standing.instantaneous, width: 1.6, dash: [5, 3] },
          ...(W.z2.length
            ? [
                {
                  x: W.z2.map((z) => z / lambda1),
                  y: W.Henv2.map((v) => v * eta1Abs),
                  color: T.muted,
                  label: S.standing.transmittedH,
                  dash: [2, 2],
                  width: 1.2,
                },
                {
                  x: W.z2.map((z) => z / lambda1),
                  y: instH2.map((v) => v * eta1Abs),
                  color: T.accent,
                  dash: [5, 3],
                  width: 1.2,
                },
                {
                  x: W.z2.map((z) => z / lambda1),
                  y: W.Henv2.map((v) => -v * eta1Abs),
                  color: T.muted,
                  dash: [2, 2],
                  width: 1.2,
                },
              ]
            : []),
        ],
        vlines: [{ x: 0, color: T.axis, label: 'z = 0', dash: [2, 3] }],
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
  const rows: Row[] = [];
  for (const z of W.nodes.E.slice(0, 3)) {
    rows.push({ type: partial ? S.standing.minE : S.standing.nodeE, z, zn: z / lambda1, field: g6(envelopeAt(W.z, W.Eenv, z)) });
  }
  for (const z of W.antinodes.E.slice(0, 2)) {
    rows.push({ type: partial ? S.standing.maxE : S.standing.antinodeE, z, zn: z / lambda1, field: g6(envelopeAt(W.z, W.Eenv, z)) });
  }
  for (const z of W.nodes.H.slice(0, 2)) {
    rows.push({ type: partial ? S.standing.minH : S.standing.nodeH, z, zn: z / lambda1, field: partial ? g6(envelopeAt(W.z, W.Henv, z)) : '0 (ideal)' });
  }

  const swrTxt = Number.isFinite(W.swr) ? fixed(W.swr, 3) : Number.isNaN(W.swr) ? 'n/a' : '∞';
  const hoverVals = hover
    ? {
        zn: hover.x,
        eEnv: hover.x <= 0 ? envelopeAt(W.z, W.Eenv, hover.x * lambda1) : envelopeAt(W.z2, W.Eenv2, hover.x * lambda1),
        eInst:
          hover.x <= 0
            ? envelopeAt(W.z, instRef.current.instE, hover.x * lambda1)
            : envelopeAt(W.z2, instRef.current.instE2, hover.x * lambda1),
        hEnv: hover.x <= 0 ? envelopeAt(W.z, W.Henv, hover.x * lambda1) : envelopeAt(W.z2, W.Henv2, hover.x * lambda1),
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
              <b>angle(Γ) + 2 k_z1 z = (2m+1)π</b>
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