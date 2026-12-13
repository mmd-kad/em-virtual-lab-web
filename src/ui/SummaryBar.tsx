/**
 * The one summary row of the app (Phase 0, item 6). It replaces the old
 * animation read-out and the footer status, which showed the same numbers in two
 * different formats. Formatting rules: readable frequency (1.00 GHz), at most
 * four significant digits, true minus signs, one separator style.
 */
import type { JSX } from 'preact';
import { freq, length, sig } from '../lib/format';
import { S } from '../i18n/en';
import { single, standing } from '../state/store';
import { Rich } from './Rich';

/** a + bi, and just "a" when the imaginary part is numerically zero. */
function cxShort(re: number, im: number): string {
  const imTxt = sig(Math.abs(im), 4);
  if (Math.abs(im) < 1e-12 || imTxt === '0') return sig(re, 4);
  return `${sig(re, 4)} ${im >= 0 ? '+' : '−'} ${imTxt}i`;
}

function Item(props: { label: string; value: string; hint?: string }): JSX.Element {
  return (
    <span class="summary-item" title={props.hint}>
      <i>
        <Rich text={props.label} />
      </i>
      <b>{props.value}</b>
    </span>
  );
}

export function SummaryBar(): JSX.Element {
  const S0 = single.value;
  const W = standing.value;
  if (!S0) {
    return (
      <footer class="summary mono">
        <span class="summary-item">{S.status.invalid}</span>
      </footer>
    );
  }

  const thetaT = S0.is_PEC ? '—' : S0.is_TIR ? 'evanescent' : `${sig(S0.theta_t_deg, 4)}°`;
  const swr = W ? (Number.isFinite(W.swr) ? sig(W.swr, 4) : Number.isNaN(W.swr) ? 'n/a (lossy)' : '∞') : '—';

  return (
    <footer class="summary mono">
      <Item label={S.status.regime} value={S.regimes[S0.regime]} />
      <Item label={S.status.freq} value={freq(S0.P.f_Hz)} />
      <Item label={S.status.lambda0} value={length(S0.lambda0)} />
      <Item label={S.status.thetaT} value={thetaT} hint="refraction angle" />
      <Item label={S.status.gamma} value={cxShort(S0.Gamma.re, S0.Gamma.im)} />
      <Item label={S.status.tau} value={cxShort(S0.tau.re, S0.tau.im)} />
      <Item label="R" value={sig(S0.R, 4)} />
      <Item label="T" value={sig(S0.T, 4)} />
      <Item label={S.status.swr} value={swr} />
    </footer>
  );
}
