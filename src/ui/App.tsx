/**
 * Application shell: the always-visible controls, the tab strip, the active tab
 * and the status line (regime, Γ, τ, R, T — the same read-out as the MATLAB
 * app's status label).
 */
import type { JSX } from 'preact';
import { cxTxt, fixed, g6 } from '../lib/format';
import { S } from '../i18n/en';
import { anim, lastError, playing, requestRedraw, single, tab, standing, type TabId } from '../state/store';
import { AnimationTab } from './tabs/AnimationTab';
import { MediaTab } from './tabs/MediaTab';
import { ResultsTab } from './tabs/ResultsTab';
import { StandingTab } from './tabs/StandingTab';
import { SweepTab } from './tabs/SweepTab';
import { Sidebar } from './Sidebar';

const TABS: TabId[] = ['animation', 'media', 'standing', 'sweep', 'results'];

export function App(): JSX.Element {
  const active = tab.value;
  const err = lastError.value;
  const S0 = single.value;
  const W = standing.value;

  return (
    <div class="app">
      <Sidebar
        onPhase={(deg) => {
          anim.phase = (deg * Math.PI) / 180;
          if (playing.value) playing.value = false;
          anim.playing = false;
          requestRedraw();
        }}
      />

      <main class="main">
        <nav class="tabs" role="tablist">
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active === id}
              class={`tab ${active === id ? 'is-active' : ''}`}
              onClick={() => {
                tab.value = id;
              }}
            >
              {S.tabs[id]}
            </button>
          ))}
        </nav>

        {err ? (
          <div class="banner" role="alert">
            <b>{S.common.error}.</b> <span class="mono">{err}</span>
          </div>
        ) : null}

        <div class="content">
          {active === 'animation' ? <AnimationTab /> : null}
          {active === 'media' ? <MediaTab /> : null}
          {active === 'standing' ? <StandingTab /> : null}
          {active === 'sweep' ? <SweepTab /> : null}
          {active === 'results' ? <ResultsTab /> : null}
        </div>

        <footer class="status mono">
          {S0 ? (
            <>
              <span>
                <i>{S.status.regime}</i> {S.regimes[S0.regime]}
              </span>
              <span>
                <i>{S.status.gamma}</i> {cxTxt(S0.Gamma.re, S0.Gamma.im, 4)}
              </span>
              <span>
                <i>{S.status.tau}</i> {cxTxt(S0.tau.re, S0.tau.im, 4)}
              </span>
              <span>
                R = {fixed(S0.R, 4)}
              </span>
              <span>
                T = {fixed(S0.T, 4)}
              </span>
              <span>
                {S.status.swr} = {W ? (Number.isFinite(W.swr) ? fixed(W.swr, 3) : Number.isNaN(W.swr) ? 'n/a' : '∞') : '—'}
              </span>
              <span>
                λ₀ = {g6(S0.lambda0)} m
              </span>
            </>
          ) : (
            <span>{S.status.invalid}</span>
          )}
        </footer>
      </main>
    </div>
  );
}