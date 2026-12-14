/**
 * Application shell (B1 §4). One DOM, one control surface, four layout modes
 * measured on the shell container (never on the UA):
 *
 *   compact  <600   app bar · result strip · field view · bottom nav · bottom sheet
 *   medium   600-1023  app bar · strip · tabs · content + inline-end drawer
 *   expanded 1024-1439 static control column on the left
 *   large    >=1440    same, wider
 *
 * The result strip sits under the app bar in every mode (it replaced both the
 * footer summary and the phone read-out — U4b). Keyboard: Space, arrows, R.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import {
  lastError,
  modeFor,
  nudgePhase,
  requestRedraw,
  resetPhase,
  shellMode,
  tab,
  togglePlay,
  type TabId,
} from '../state/store';
import { AnimationTab } from './tabs/AnimationTab';
import { MediaTab } from './tabs/MediaTab';
import { ResultsTab } from './tabs/ResultsTab';
import { StandingTab } from './tabs/StandingTab';
import { SweepTab } from './tabs/SweepTab';
import { Controls } from './Controls';
import { ResultStrip } from './SummaryBar';
import { ThemeToggle } from './ThemeToggle';
import { BottomNav } from './BottomNav';
import { BottomSheet } from './BottomSheet';
import { IconSystem } from './icons';

const TABS: TabId[] = ['animation', 'media', 'standing', 'sweep', 'results'];

export function App(): JSX.Element {
  const mode = shellMode.value;
  const active = tab.value;
  const err = lastError.value;
  const shell = useRef<HTMLDivElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(true);

  /** One observer drives the mode signal and every canvas re-fit (L-07). */
  useEffect(() => {
    const el = shell.current;
    if (!el) return;
    const apply = (): void => {
      const next = modeFor(el.clientWidth, window.innerHeight);
      if (next !== shellMode.value) shellMode.value = next;
      requestRedraw();
    };
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(apply);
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

  const compact = mode === 'compact';

  return (
    <div class="shell" data-mode={mode} ref={shell} data-testid="shell">
      <header class="appbar" data-testid="app-bar">
        <span class="brand-mark" aria-hidden="true">
          EM
        </span>
        <h1 class="appbar-title">{S.appTitle}</h1>
        {mode === 'medium' ? (
          <button
            type="button"
            class={`iconbtn ${drawerOpen ? 'is-active' : ''}`}
            aria-label={drawerOpen ? S.shell.closeControls : S.shell.openControls}
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(!drawerOpen)}
            data-testid="drawer-toggle"
          >
            <IconSystem />
          </button>
        ) : null}
        <ThemeToggle />
      </header>

      <ResultStrip />

      {!compact ? (
        <nav class="tabs" role="tablist" aria-label={S.shell.nav}>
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
              {S.tabs[id]}
            </button>
          ))}
        </nav>
      ) : null}

      {err ? (
        <div class="banner" role="alert">
          <b>{S.common.error}.</b> <span class="mono">{err}</span>
        </div>
      ) : null}

      <main class="workarea">
        <div class="content" id="tabpanel" role="tabpanel" aria-labelledby={`tab-${active}`}>
          {active === 'animation' ? <AnimationTab /> : null}
          {active === 'media' ? <MediaTab /> : null}
          {active === 'standing' ? <StandingTab /> : null}
          {active === 'sweep' ? <SweepTab /> : null}
          {active === 'results' ? <ResultsTab /> : null}
        </div>
      </main>

      {!compact ? (
        <aside
          class={`controls-panel ${mode === 'medium' ? 'is-drawer' : ''}`}
          data-open={mode === 'medium' ? String(drawerOpen) : 'true'}
          data-testid="controls-panel"
          aria-label={S.shell.controls}
        >
          <Controls variant="sidebar" />
        </aside>
      ) : (
        <>
          <BottomSheet />
          <BottomNav />
        </>
      )}
    </div>
  );
}
