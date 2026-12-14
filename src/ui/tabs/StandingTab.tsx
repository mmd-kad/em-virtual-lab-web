/**
 * Standing Wave tab — |E| and η|H| envelopes along z at x = 0 with the analytic
 * node/antinode positions, the instantaneous curve at the current phase, the
 * transmitted evanescent/decaying envelope on the z > 0 side, and the numeric
 * table of extrema. Port of the MATLAB tab of the same name.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { drawPlot } from '../../render/plot';
import { T } from '../../render/theme';
import { cxTxt, eng, fixed, g6, phaseTxt } from '../../lib/format';
import { S } from '../../i18n/en';
import { anim, params, redrawTick, single, standing } from '../../state/store';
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

    const vlinesE = W.nodes.E.map((z) => ({ x: z / lambda1, color: T.node, dash: [3, 3] }));
    const vlinesH = W.nodes.H.map((z) => ({ x: z / lambda1, color: T.node, dash: [3, 3] }));

    if (eRef.current) {
      drawPlot(eRef.current, {
        title: `Standing wave: dominant *E* (${S0.pol === 'TE' ? '*E*_{y}' : '*E*_{x}'}),  SWR = ${
          Number.isFinite(W.swr) ? fixed(W.swr, 3) : Number.isNaN(W.swr) ? 'n/a (lossy)' : '∞'
        }`,
        xlabel: '*z* / *λ*_{1}',
        ylabel: '|*E*|  [V/m]',
        series: [
          { x: zn, y: W.Eenv, color: T.e, label: S.standing.envelope },
          { x: zn, y: instE, color: T.accent, label: S.standing.instantaneous, width: 1.2, dash: [5, 3] },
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
              ]
            : []),
        ],
        vlines: vlinesE,
      });
    }
    if (hRef.current) {
      drawPlot(hRef.current, {
        title: `Standing wave: dominant *H* (${S0.pol === 'TE' ? '*H*_{x}' : '*H*_{y}'}),  *η*_{1}|*H*| envelope`,
        xlabel: '*z* / *λ*_{1}',
        ylabel: '*η*_{1}|*H*|  [V/m equivalent]',
        series: [
          { x: zn, y: W.Henv, color: T.h, label: S.standing.envelope },
          { x: zn, y: instH, color: T.accent, label: S.standing.instantaneous, width: 1.2, dash: [5, 3] },
          ...(W.z2.length
            ? [
                {
                  x: W.z2.map((z) => z / lambda1),
                  y: W.Henv2,
                  color: T.muted,
                  label: S.standing.transmittedH,
                  dash: [2, 2],
                  width: 1.2,
                },
              ]
            : []),
        ],
        vlines: vlinesH,
      });
    }
    // tick is a dependency on purpose: a phase change repaints while paused
  }, [W, S0, tick, sizeTick]);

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

  return (
    <div class="tab-body standing-tab">
      <div class="grid-2">
        <canvas ref={eRef} class="plot" />
        <canvas ref={hRef} class="plot" />
      </div>

      <div class="grid-2">
        <Card title={`Extrema  (${P.view.win_z.toFixed(2)} λ₀ window)`}>
          <table class="table">
            <thead>
              <tr>
                <th>{S.standing.tableType}</th>
                <th>{S.standing.tableZ}</th>
                <th>
                  <Rich text={S.standing.tableZn} />
                </th>
                <th>{S.standing.tableField}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((r, i) => (
                  <tr key={i}>
                    <td>{r.type}</td>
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
          {partial ? <p class="hint">{S.standing.partial}</p> : null}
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
              <span>k_z1</span>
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
                  <span>|J_s|</span>
                  <b>{g6(Math.abs(W.Js))} A/m</b>
                </div>
                <div>
                  <span>ρ_s</span>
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