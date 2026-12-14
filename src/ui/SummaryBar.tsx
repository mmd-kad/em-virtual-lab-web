/**
 * Two renderings of the same derived numbers:
 *  - SummaryBar: the single status row at the bottom of the app (Phase 0 §3.6);
 *  - LivePanel: the vertical "Live values" panel that fills the space beside the
 *    canvases on a wide monitor (Phase 1 §4.1) — it carries the medium data and
 *    special angles that the bottom row does not repeat.
 */
import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { cxTxt, freq, length, sci, sig } from '../lib/format';
import { S } from '../i18n/en';
import { presetId, single, standing } from '../state/store';
import { Rich } from './Rich';

/** a + bi, and just "a" when the imaginary part is numerically zero. */
function cxShort(re: number, im: number): string {
  const imTxt = sig(Math.abs(im), 4);
  if (Math.abs(im) < 1e-12 || imTxt === '0') return sig(re, 4);
  return `${sig(re, 4)} ${im >= 0 ? '+' : '−'} ${imTxt}i`;
}

function Item(props: { label: string; value: string; hint?: string; key2?: boolean }): JSX.Element {
  return (
    <span class={`summary-item ${props.key2 ? 'is-key' : ''}`} title={props.hint}>
      <span class="label">
        <Rich text={props.label} />
      </span>
      <b>
        <Rich text={props.value} />
      </b>
    </span>
  );
}

export interface SummaryItem {
  label: string;
  value: string;
  hint?: string;
  key?: boolean;
  /** Shown in the phone strip even when collapsed. */
  compact?: boolean;
}

/** The numbers the result strip shows, in one place. */
export function summaryItems(): SummaryItem[] {
  const S0 = single.value;
  const W = standing.value;
  if (!S0) return [{ label: S.status.regime, value: S.status.invalid, compact: true }];
  const thetaT = S0.is_PEC ? '—' : S0.is_TIR ? S.status.evanescent : `${sig(S0.theta_t_deg, 4)}°`;
  const swr = W ? (Number.isFinite(W.swr) ? sig(W.swr, 4) : Number.isNaN(W.swr) ? 'n/a' : '∞') : '—';
  return [
    { label: S.status.regime, value: S.regimesShort?.[S0.regime] ?? S.regimes[S0.regime], compact: true },
    { label: S.status.freq, value: freq(S0.P.f_Hz) },
    { label: S.status.lambda0, value: length(S0.lambda0) },
    { label: S.status.thetaT, value: thetaT, hint: 'refraction angle' },
    { label: S.status.gamma, value: cxShort(S0.Gamma.re, S0.Gamma.im), key: true, compact: true },
    { label: S.status.tau, value: cxShort(S0.tau.re, S0.tau.im), key: true },
    { label: '*R*', value: sig(S0.R, 4), key: true, compact: true },
    { label: '*T*', value: sig(S0.T, 4), key: true },
    { label: S.status.swr, value: swr },
  ];
}

/**
 * One result strip in every mode (B1a). CSS decides how much of it is shown: on a
 * phone only the three compact items plus the "more" toggle, on wider shells the
 * full row. Replaces the separate phone read-out (U4b).
 */
export function ResultStrip(): JSX.Element {
  const [open, setOpen] = useState(false);
  const items = summaryItems();
  return (
    <footer class={`summary mono ${open ? 'is-open' : ''}`} data-testid="result-strip">
      {items.map((it) => (
        <span key={it.label} class={`summary-item ${it.key ? 'is-key' : ''} ${it.compact ? 'is-compact-item' : ''}`} title={it.hint}>
          <span class="label">
            <Rich text={it.label} />
          </span>
          <b>
            <Rich text={it.value} />
          </b>
        </span>
      ))}
      <button
        type="button"
        class="strip-more"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        data-testid="strip-more"
      >
        {open ? S.strip.less : S.strip.more}
      </button>
    </footer>
  );
}

export function SummaryBar(): JSX.Element {
  const S0 = single.value;
  const W = standing.value;

  if (!S0) {
    return (
      <footer class="summary mono" data-testid="result-strip">
        <span class="summary-item">{S.status.invalid}</span>
      </footer>
    );
  }

  const thetaT = S0.is_PEC ? '—' : S0.is_TIR ? 'evanescent' : `${sig(S0.theta_t_deg, 4)}°`;
  const swr = W ? (Number.isFinite(W.swr) ? sig(W.swr, 4) : Number.isNaN(W.swr) ? 'n/a (lossy)' : '∞') : '—';

  return (
    <footer class="summary mono" data-testid="result-strip">
      <Item label={S.status.regime} value={S.regimes[S0.regime]} />
      <Item label={S.status.freq} value={freq(S0.P.f_Hz)} />
      <Item label={S.status.lambda0} value={length(S0.lambda0)} />
      <Item label={S.status.thetaT} value={thetaT} hint="refraction angle" />
      <Item key2 label={S.status.gamma} value={cxShort(S0.Gamma.re, S0.Gamma.im)} />
      <Item key2 label={S.status.tau} value={cxShort(S0.tau.re, S0.tau.im)} />
      <Item key2 label="*R*" value={sig(S0.R, 4)} />
      <Item key2 label="*T*" value={sig(S0.T, 4)} />
      <Item label={S.status.swr} value={swr} />
    </footer>
  );
}

function Row(props: { label: string; value: string }): JSX.Element {
  return (
    <div class="live-row">
      <span class="label">
        <Rich text={props.label} />
      </span>
      <b>
        <Rich text={props.value} />
      </b>
    </div>
  );
}

export function LivePanel(): JSX.Element {
  const S0 = single.value;
  const W = standing.value;
  if (!S0) return <aside class="live-panel">{S.status.invalid}</aside>;
  const preset = presetId.value;
  const presetName = preset ? `${S.presetChips[preset]?.name ?? preset} · ${S.presetChips[preset]?.tag ?? ''}` : S.transport.custom;
  const swr = W ? (Number.isFinite(W.swr) ? sig(W.swr, 4) : Number.isNaN(W.swr) ? 'n/a' : '∞') : '—';

  return (
    <aside class="live-panel mono" aria-label={S.live.title}>
      <h2 class="live-title">
        {S.live.title} <span class="live-preset">{presetName}</span>
      </h2>
      <Row label={S.live.medium1} value={`n = ${cxTxt(S0.n1.re, S0.n1.im, 4)}`} />
      <Row label={`η_{1} [Ω]`} value={cxTxt(S0.eta1.re, S0.eta1.im, 4)} />
      <Row label={`λ_{1}`} value={length(S0.lambda1)} />
      <Row label={`α_{1} [Np/m]`} value={sci(S0.att1)} />
      {S0.is_PEC ? (
        <Row label={S.live.medium2} value={S.controls.modePec} />
      ) : (
        <>
          <Row label={S.live.medium2} value={`n = ${cxTxt(S0.n2.re, S0.n2.im, 4)}`} />
          <Row label={`η_{2} [Ω]`} value={cxTxt(S0.eta2.re, S0.eta2.im, 4)} />
          <Row label={`λ_{2}`} value={length(S0.lambda2)} />
          <Row label={`α_{2} [Np/m]`} value={sci(S0.att2)} />
        </>
      )}
      <Row label={S.live.thetaT} value={S0.is_PEC ? '—' : S0.is_TIR ? 'evanescent' : `${sig(S0.theta_t_deg, 4)}°`} />
      <Row label={S.live.thetaB} value={Number.isNaN(S0.theta_B_deg) ? '—' : `${sig(S0.theta_B_deg, 4)}° (${S0.theta_B_src})`} />
      <Row label={S.live.thetaC} value={Number.isNaN(S0.theta_c_deg) ? '—' : `${sig(S0.theta_c_deg, 4)}°`} />
      <Row label={S.live.swr} value={swr} />
    </aside>
  );
}
