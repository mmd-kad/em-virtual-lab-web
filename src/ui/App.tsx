/**
 * Application shell (Phase 1 §4.1).
 *
 * DOM order: header, tabs, content, summary, controls. On a phone the controls
 * (sidebar) are moved *after* the simulation with grid `order`, so the header,
 * the tabs, the E map and the transport bar are visible without scrolling; on
 * desktop the sidebar is the left column again.
 *
 * Keyboard (when focus is not in a form control): Space play/pause, ← → step the
 * phase, R reset it (§4.2).
 */
import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import { useMedia } from '../lib/useMedia';
import {
  lastError,
  nudgePhase,
  requestRedraw,
  resetPhase,
  tab,
  togglePlay,
  type TabId,
} from '../state/store';
import { AnimationTab } from './tabs/AnimationTab';
import { MediaTab } from './tabs/MediaTab';
import { ResultsTab } from './tabs/ResultsTab';
import { StandingTab } from './tabs/StandingTab';
import { SweepTab } from './tabs/SweepTab';
import { Sidebar } from './Sidebar';
import { SummaryBar } from './SummaryBar';
import { ThemeToggle } from './ThemeToggle';

const TABS: TabId[] = ['animation', 'media', 'standing', 'sweep', 'results'];

export function App(): JSX.Element {
  const active = tab.value;
  const err = lastError.value;
  const narrow = useMedia('(max-width: 719px)');
  const shell = useRef<HTMLDivElement>(null);

  /**
   * One observer for the shell: a canvas whose container changes size without a
   * window resize (drawer, sheet, sidebar collapse) would otherwise keep a stale
   * backing store (L-07). Redraw is coalesced through the existing tick.
   */
  useEffect(() => {
    const el = shell.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => requestRedraw());
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || t?.isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        nudgePhase(-5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nudgePhase(5);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        resetPhase();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div class="app" ref={shell} data-testid="shell">
      <main class="main">
        <header class="topbar" data-testid="app-bar">
          <span class="brand-mark">EM</span>
          <div class="topbar-text">
            <h1 class="topbar-title">{S.appTitle}</h1>
            {narrow ? null : <p class="topbar-sub">{S.appSubtitle}</p>}
          </div>
          <ThemeToggle />
        </header>

        <nav class="tabs" role="tablist" aria-label="Panels">
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              data-testid={`tab-${id}`}
              aria-selected={active === id}
              aria-controls="tabpanel"
              class={`tab ${active === id ? 'is-active' : ''}`}
              onClick={() => {
                tab.value = id;
              }}
            >
              {narrow ? S.tabsShort[id] : S.tabs[id]}
            </button>
          ))}
        </nav>

        {err ? (
          <div class="banner" role="alert">
            <b>{S.common.error}.</b> <span class="mono">{err}</span>
          </div>
        ) : null}

        <div class="content" id="tabpanel" role="tabpanel" aria-labelledby={`tab-${active}`}>
          {active === 'animation' ? <AnimationTab /> : null}
          {active === 'media' ? <MediaTab /> : null}
          {active === 'standing' ? <StandingTab /> : null}
          {active === 'sweep' ? <SweepTab /> : null}
          {active === 'results' ? <ResultsTab /> : null}
        </div>

        <SummaryBar />
      </main>

      <Sidebar />
    </div>
  );
}
