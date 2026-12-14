/**
 * Application shell (B1a) — CSS-first.
 *
 * The whole structure is in the DOM from the first paint and the *container*
 * decides where each piece goes (container queries on #app); JS only adds
 * behaviour: the sheet snap state, `inert` on a collapsed body, the medium
 * drawer's open flag, keyboard shortcuts. Nothing about the layout waits for a
 * measurement, which is what made the first paint look "half loaded" (U3).
 *
 * #app  -> container "shell"
 *  .shell (grid)  app bar | result strip | tabs | work area | controls | nav
 *    compact  : tabs hidden, controls are a bottom sheet, bottom nav visible
 *    medium   : tabs + inline-end drawer (toggle), no nav
 *    expanded+: static control column on the left
 */
import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import { useMedia } from '../lib/useMedia';
import { lastError, nudgePhase, resetPhase, tab, togglePlay, type TabId } from '../state/store';
import { AnimationTab } from './tabs/AnimationTab';
import { MediaTab } from './tabs/MediaTab';
import { ResultsTab } from './tabs/ResultsTab';
import { StandingTab } from './tabs/StandingTab';
import { SweepTab } from './tabs/SweepTab';
import { Controls } from './Controls';
import { ResultStrip } from './SummaryBar';
import { ThemeToggle } from './ThemeToggle';
import { BottomNav, ICONS } from './BottomNav';
import { SheetChrome, SNAP_ORDER, type Snap } from './SheetChrome';
import { IconSystem } from './icons';

const TABS: TabId[] = ['animation', 'media', 'standing', 'sweep', 'results'];

export function App(): JSX.Element {
  const active = tab.value;
  const err = lastError.value;
  /** True while the controls panel is acting as the bottom sheet (behaviour only). */
  const asSheet = useMedia('(max-width: 599px)');
  const [drawerOpen, setDrawerOpen] = useState(
    () =>
      typeof window === 'undefined' ||
      window.matchMedia('(min-width: 720px) and (min-height: 500px)').matches,
  );
  /** Sheet snap: behaviour only — the panel is already positioned, so the map is
   *  never resized while the sheet moves. */
  const [snap, setSnap] = useState<Snap>('peek');
  const cycleSnap = (): void => setSnap(SNAP_ORDER[(SNAP_ORDER.indexOf(snap) + 1) % SNAP_ORDER.length]!);
  const dragSnap = (dy: number): void => {
    if (dy > 40) setSnap(snap === 'full' ? 'half' : 'peek');
    else if (dy < -40) setSnap(snap === 'peek' ? 'half' : 'full');
  };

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
      } else if (e.key === 'Escape' && window.matchMedia('(max-width: 1023px)').matches) {
        e.preventDefault();
        setDrawerOpen(false);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        resetPhase();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div class="shell" data-testid="shell">
      <header class="appbar" data-testid="app-bar">
        <span class="brand-mark" aria-hidden="true">
          EM
        </span>
        <h1 class="appbar-title">{S.appTitle}</h1>
        <button
          type="button"
          class={`iconbtn drawer-toggle ${drawerOpen ? 'is-active' : ''}`}
          aria-label={drawerOpen ? S.shell.closeControls : S.shell.openControls}
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(!drawerOpen)}
          data-testid="drawer-toggle"
        >
          <IconSystem />
        </button>
        <ThemeToggle />
      </header>

      <ResultStrip />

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
            <span class="tab-icon" aria-hidden="true">
              {ICONS[id]}
            </span>
            <span class="label-long">{S.tabs[id]}</span>
            <span class="label-short">{S.tabsShort[id]}</span>
          </button>
        ))}
      </nav>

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

      <aside
        class="controls-panel"
        data-open={String(drawerOpen)}
        data-snap={snap}
        data-testid="controls-panel"
        aria-label={S.shell.controls}
      >
        <SheetChrome snap={snap} onCycle={cycleSnap} onDrag={dragSnap} />
        <div class="controls-body" data-testid="controls" inert={asSheet && snap === 'peek' ? true : undefined}>
          <Controls />
        </div>
      </aside>
      <button
        type="button"
        class="drawer-scrim"
        aria-label={S.shell.closeControls}
        data-testid="drawer-scrim"
        onClick={() => setDrawerOpen(false)}
      />

      <BottomNav />
    </div>
  );
}
