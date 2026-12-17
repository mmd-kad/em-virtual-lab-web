/**
 * Results and Theory tab (B3, finishing U4f/U5d): the numeric report as
 * grouped tables (Media · Geometry · Coefficients · Power · Special angles ·
 * Standing wave · PEC surface), Copy (text report) and CSV (angle sweep)
 * export buttons, and the formula panel as collapsible cards with the
 * current key values substituted at the top.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { buildReport } from '../../lib/report';
import { THEORY } from '../../lib/theory';
import { cxTxt, eng, fixed, g6, phaseTxt } from '../../lib/format';
import { complexThetaT, constPhaseAngleDeg } from '../../lib/angles';
import { S } from '../../i18n/en';
import { bothPol, params, single, standing, sweep } from '../../state/store';
import { Button, Card } from '../widgets';
import { Rich } from '../Rich';

export function ResultsTab(): JSX.Element {
  const S0 = single.value;
  const W = standing.value;
  const C = sweep.value;
  const [copied, setCopied] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  /**
   * A scroll container that cannot be reached with the keyboard is an axe
   * "serious" finding; a container that is always in the Tab order wastes stops
   * (the Phase 0 requirement). So the tabindex follows the actual overflow:
   * 0 while the content is wider than the box, -1 when it fits.
   */
  useEffect(() => {
    const sync = (): void => {
      const nodes = root.current?.querySelectorAll<HTMLElement>('.eq-body, .table-scroll') ?? [];
      nodes.forEach((el) => {
        const overflows =
          el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
        el.tabIndex = overflows ? 0 : -1;
        el.classList.toggle('is-scrollable', overflows);
      });
    };
    sync();
    void document.fonts?.ready.then(sync);
    const ro = new ResizeObserver(sync);
    if (root.current) ro.observe(root.current);
    window.addEventListener('resize', sync);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', sync);
    };
  });

  const lines = useMemo(() => (S0 ? buildReport(S0, W) : []), [S0, W]);

  // KaTeX loads lazily on first visit to this tab (B6, P-01): it used to be
  // modulepreloaded on every page load (~85 KB gzip) although most sessions
  // never open Results.
  const [html, setHtml] = useState<Array<{ note: string; html: string }> | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => {
    let dead = false;
    void Promise.all([import('katex'), import('katex/dist/katex.min.css')])
      .then(([mod]) => {
        type KatexApi = { renderToString: (tex: string, opts?: Record<string, unknown>) => string };
        const katex = (((mod as { default?: unknown }).default ?? mod) as KatexApi);
        const rendered = THEORY.map((eq) => ({
          note: eq.note ?? '',
          html: katex.renderToString(eq.tex, { displayMode: true, throwOnError: false, strict: 'ignore' }),
        }));
        if (!dead) setHtml(rendered);
      })
      .catch(() => {
        if (!dead) {
          setLoadFailed(true);
          setHtml([]);
        }
      });
    return () => {
      dead = true;
    };
  }, []);

  if (!S0) {
    return (
      <div class="tab-body">
        <p class="note">{S.status.invalid}</p>
      </div>
    );
  }

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const downloadCsv = (): void => {
    if (!C) return;
    const head = 'theta_deg,absGamma_TE,absGamma_TM,absTau_TE,absTau_TM,R_TE,R_TM,T_TE,T_TM,phaseGamma_TE_deg,phaseGamma_TM_deg';
    const rows = C.theta_deg.map((th, i) => {
      const g = (v: number | undefined): string => (v === undefined || !Number.isFinite(v) ? '' : String(v));
      const tau = (t: { re: number; im: number }): number => Math.hypot(t.re, t.im);
      return [
        g(th),
        g(C.absGamma_TE[i]),
        g(C.absGamma_TM[i]),
        g(tau(C.TE.tau[i]!)),
        g(tau(C.TM.tau[i]!)),
        g(C.TE.R[i]),
        g(C.TM.R[i]),
        g(C.TE.T[i]),
        g(C.TM.T[i]),
        g(C.phaseGamma_TE_deg[i]),
        g(C.phaseGamma_TM_deg[i]),
      ].join(',');
    });
    const blob = new Blob([head + '\n' + rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'em-angle-sweep.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const swr = W ? (Number.isFinite(W.swr) ? fixed(W.swr, 4) : Number.isNaN(W.swr) ? 'n/a' : '∞') : '—';
  // M1: a lossy medium 2 has no real θt — report the constant-phase direction
  // instead of a bare "NaN°".
  const thetaT = S0.is_PEC
    ? '—'
    : S0.is_TIR
      ? S.status.evanescent
      : complexThetaT(S0)
        ? `${fixed(constPhaseAngleDeg(S0), 3)}° (const. phase)`
        : `${fixed(S0.theta_t_deg, 3)}°`;

  const groups: Array<{ title: string; rows: Array<[string, string]> }> = [
    {
      title: S.results.media,
      rows: [
        ['n₁', cxTxt(S0.n1.re, S0.n1.im, 4)],
        ['η₁ [Ω]', cxTxt(S0.eta1.re, S0.eta1.im, 4)],
        ['λ₁', eng(S0.lambda1, 'm')],
        ['α₁ [Np/m]', g6(S0.att1)],
        // A PEC has no medium 2 to describe: n₂ = Inf and α₂ = NaN are the
        // core's honest values, not something to print (m3).
        ...(S0.is_PEC
          ? ([['Medium 2', S.controls.modePec]] as Array<[string, string]>)
          : ([
              ['n₂', cxTxt(S0.n2.re, S0.n2.im, 4)],
              ['η₂ [Ω]', cxTxt(S0.eta2.re, S0.eta2.im, 4)],
              ['λ₂', eng(S0.lambda2, 'm')],
              ['α₂ [Np/m]', g6(S0.att2)],
            ] as Array<[string, string]>)),

      ],
    },
    {
      title: S.results.geometry,
      rows: [
        ['θi', `${fixed(S0.theta_i_deg, 3)}°`],
        ['θr', `${fixed(S0.theta_i_deg, 3)}°`],
        ['θt', thetaT],
        ['f', eng(S0.P.f_Hz, 'Hz')],
        ['λ₀', eng(S0.lambda0, 'm')],
      ],
    },
    {
      title: S.results.coefficients,
      rows: [
        ['Γ', cxTxt(S0.Gamma.re, S0.Gamma.im, 4)],
        ['τ', cxTxt(S0.tau.re, S0.tau.im, 4)],
        ['|Γ|', fixed(S0.absGamma, 6)],
        ['arg Γ', phaseTxt(S0.phaseGamma_deg)],
      ],
    },
    {
      title: S.results.power,
      rows: [
        ['R', fixed(S0.R, 6)],
        ['T', fixed(S0.T, 6)],
        ['R + T', fixed(S0.RplusT, 6)],
        ['SWR', swr],
      ],
    },
    {
      title: S.results.special,
      rows: [
        ['θB', Number.isFinite(S0.theta_B_deg) ? `${fixed(S0.theta_B_deg, 3)}° (${S0.theta_B_src})` : '—'],
        ['θc', Number.isFinite(S0.theta_c_deg) ? `${fixed(S0.theta_c_deg, 3)}°` : '—'],
        ['regime', S.regimes[S0.regime] ?? S0.regime],
      ],
    },
  ];
  if (W) {
    groups.push({
      title: S.results.standingGroup,
      rows: [
        ['SWR', swr],
        ['|Γ|', fixed(S0.absGamma, 6)],
        ['arg Γ', phaseTxt(S0.phaseGamma_deg)],
        ['kz1', `${cxTxt(W.kz1.re, W.kz1.im)} rad/m`],
        ['λ₁', eng(W.lambda1, 'm')],
      ],
    });
  }
  if (S0.is_PEC && W) {
    groups.push({
      title: S.results.pecSurface,
      rows: [
        ['|Js|', `${g6(Math.abs(W.Js))} A/m`],
        ['ρs', Number.isFinite(W.rho_s) ? `${g6(W.rho_s)} C/m²` : '0 (TE: no normal E)'],
      ],
    });
  }

  const sweepNi = ((): number => {
    if (!C || C.theta_deg.length === 0) return -1;
    let best = 0;
    let bd = Infinity;
    C.theta_deg.forEach((v, i) => {
      const d = Math.abs(v - S0.theta_i_deg);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  })();
  const B = bothPol.value;
  const liveFor = (note: string): string | null => {
    const n = note.trim().toLowerCase();
    const f3 = (v: number | undefined): string => (v === undefined || !Number.isFinite(v) ? '—' : fixed(v, 3));
    if (n.startsWith('snell')) return `θi = ${f3(S0.theta_i_deg)}° · θt = ${thetaT}`;
    // m4: exact values at θi, not the nearest 0.5° sweep point, so the formula
    // panel and the headline coefficients round the same way.
    if (note.trim() === 'TE' && B)
      return `|Γ|TE = ${f3(B.TE.absGamma)} · arg ΓTE = ${f3(B.TE.phaseGamma_deg)}° · |τ|TE = ${f3(B.TE.abstau)}`;
    if (note.trim() === 'TM' && B)
      return `|Γ|TM = ${f3(B.TM.absGamma)} · arg ΓTM = ${f3(B.TM.phaseGamma_deg)}° · |τ|TM = ${f3(B.TM.abstau)}`;
    if (n.startsWith('power')) return `R = ${f3(S0.R)} · T = ${f3(S0.T)} · R+T = ${f3(S0.RplusT)}`;
    if (n.startsWith('brewster'))
      return `θB TE = ${sweepNi >= 0 ? f3(C!.theta_B_TE_deg as number) + '°' : '—'} · θB TM = ${sweepNi >= 0 ? f3(C!.theta_B_TM_deg as number) + '°' : '—'}`;
    if (n.startsWith('critical')) return `θc = ${Number.isFinite(S0.theta_c_deg) ? f3(S0.theta_c_deg) + '°' : '—'}`;
    if (n.startsWith('total'))
      return S0.is_TIR ? `δ = ${eng(S0.delta, 'm')} · α = ${g6(S0.alpha)} Np/m` : 'not in TIR now';
    if (n.startsWith('swr')) return `SWR = ${swr} · |Γ| = ${f3(S0.absGamma)}`;
    if (n.startsWith('standing')) return `SWR = ${swr} · arg Γ = ${phaseTxt(S0.phaseGamma_deg)}`;
    if (n.startsWith('perfect')) return S0.is_PEC && W ? `|Js| = ${g6(Math.abs(W.Js))} A/m` : 'PEC mode: Γ = −1, τ = 0';
    if (n.startsWith('lossy') || n.startsWith('attenuation'))
      return S0.is_PEC
        ? `α₁ = ${g6(S0.att1)} Np/m · medium 2: perfect conductor`
        : `α₁ = ${g6(S0.att1)} · α₂ = ${g6(S0.att2)} Np/m`;
    return null;
  };

  const liveLine = `Γ = ${cxTxt(S0.Gamma.re, S0.Gamma.im, 3)} · τ = ${cxTxt(
    S0.tau.re,
    S0.tau.im,
    3,
  )} · θB = ${Number.isFinite(S0.theta_B_deg) ? `${fixed(S0.theta_B_deg, 2)}°` : '—'} · θc = ${
    Number.isFinite(S0.theta_c_deg) ? `${fixed(S0.theta_c_deg, 2)}°` : '—'
  } · θᵢ = ${fixed(params.value.theta_i_deg as number, 2)}°`;

  return (
    <div class="tab-body results-tab" ref={root}>
      <Card title={S.results.reportTitle} class="report-card">
        <div class="report-actions">
          <Button label={copied ? S.results.copied : S.results.copy} kind="ghost" onClick={() => void copy()} />
          <Button label={S.results.csv} kind="ghost" onClick={downloadCsv} />
        </div>
        <div class="grid-2">
          {groups.map((grp) => (
            <div class="table-scroll" key={grp.title}>
              <h3 class="group-subtitle">{grp.title}</h3>
              <table class="table">
                <thead>
                  <tr>
                    <th>{S.results.quantity}</th>
                    <th>{S.results.value}</th>
                  </tr>
                </thead>
                <tbody>
                  {grp.rows.map(([k, v]) => (
                    <tr key={k}>
                      <td>{k}</td>
                      <td class="mono">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </Card>

      <Card title={S.results.theoryTitle} class="theory-card">
        <p class="hint mono theory-live" data-testid="theory-live">
          {liveLine}
        </p>
        {html === null ? <p class="hint">{S.results.loading}</p> : null}
        {loadFailed ? <p class="hint">{S.results.formulasUnavailable}</p> : null}
        <div class="theory">
          {(html ?? []).map((eq, i) => (
            <details class="eq" key={i} open>
              <summary><Rich text={eq.note || `${S.results.equation} ${i + 1}`} /></summary>
              {liveFor(eq.note) ? <p class="hint mono theory-live">{liveFor(eq.note)}</p> : null}
              <div class="eq-body" dangerouslySetInnerHTML={{ __html: eq.html }} />
            </details>
          ))}
        </div>
      </Card>
    </div>
  );
}
