/**
 * Application shell: the always-visible controls, the tab strip, the active tab
 * and the single summary row (Phase 0, item 6 — the footer status and the
 * animation read-out used to duplicate the same numbers in two formats).
 */
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import { lastError, tab, type TabId } from '../state/store';
import { AnimationTab } from './tabs/AnimationTab';
import { MediaTab } from './tabs/MediaTab';
import { ResultsTab } from './tabs/ResultsTab';
import { StandingTab } from './tabs/StandingTab';
import { SweepTab } from './tabs/SweepTab';
import { Sidebar } from './Sidebar';
import { SummaryBar } from './SummaryBar';

const TABS: TabId[] = ['animation', 'media', 'standing', 'sweep', 'results'];

export function App(): JSX.Element {
  const active = tab.value;
  const err = lastError.value;

  return (
    <div class="app">
      <Sidebar />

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

        <SummaryBar />
      </main>
    </div>
  );
}
