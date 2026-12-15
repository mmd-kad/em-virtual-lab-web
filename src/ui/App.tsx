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
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import { useMedia } from '../lib/useMedia';
import { anim, lastError, nudgePhase, playing, presetId, resetPhase, single, tab, togglePlay, type TabId } from '../state/store';
import { fixed } from '../lib/format';
import { AnimationTab } from './tabs/AnimationTab';

type LazyTab = () => JSX.Element;

/** Load a tab chunk only when first activated (B6, P-01 budget). */
function useLazyTab(load: () => Promise<Record<string, unknown>>, key: string, enabled: boolean): LazyTab | null {
  const [Comp, setComp] = useState<LazyTab | null>(null);
  useEffect(() => {
    if (!enabled || Comp) return;
    let dead = false;
    void load().then((m) => {
      if (!dead) setComp(() => m[key] as LazyTab);
    });
    return () => {
      dead = true;
    };
  }, [enabled, Comp, load]);
  return Comp;
}
import { Controls } from './Controls';
import { ResultStrip } from './SummaryBar';
import { ThemeToggle } from './ThemeToggle';
import { BottomNav, ICONS } from './BottomNav';
import { SheetChrome, SNAP_ORDER, type Snap } from './SheetChrome';
import { IconGithub, IconHelp, IconInstall, IconSystem } from './icons';
import { HelpSheet } from './HelpSheet';

const TABS: TabId[] = ['animation', 'media', 'standing', 'sweep', 'results'];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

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
  const MediaTab = useLazyTab(() => import('./tabs/MediaTab'), 'MediaTab', active === 'media');
  const StandingTab = useLazyTab(() => import('./tabs/StandingTab'), 'StandingTab', active === 'standing');
  const SweepTab = useLazyTab(() => import('./tabs/SweepTab'), 'SweepTab', active === 'sweep');
  const ResultsTab = useLazyTab(() => import('./tabs/ResultsTab'), 'ResultsTab', active === 'results');
  const [helpOpen, setHelpOpen] = useState(false);
  const helpOpenRef = useRef(false);
  helpOpenRef.current = helpOpen;
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);

  // PWA install prompt (B6): shown only when the browser offers it.
  useEffect(() => {
    const onBip = (e: Event): void => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBip);
    return () => window.removeEventListener('beforeinstallprompt', onBip);
  }, []);
  const liveRef = useRef<HTMLDivElement>(null);

  // Document title follows the active tab (A-04).
  useEffect(() => {
    document.title = `${S.tabs[active]} · ${S.appTitle}`;
    try {
      window.localStorage.setItem('emlab.lastTab', active);
    } catch {
      /* storage unavailable */
    }
  }, [active]);

  // Polite live announcements (A-06): debounced key results after parameter
  // changes, and preset names when a preset is applied.
  useEffect(() => {
    let timer = 0;
    let first = true;
    const put = (txt: string): void => {
      if (liveRef.current) liveRef.current.textContent = txt;
    };
    const off1 = single.subscribe((S0) => {
      if (first) {
        first = false;
        return;
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (S0) {
          put(
            S.a11y.liveSummary
              .replace('{theta}', fixed(S0.theta_i_deg, 1))
              .replace('{gamma}', fixed(S0.absGamma, 2))
              .replace('{r}', fixed(S0.R, 3)),
          );
        }
      }, 700);
    });
    const off2 = presetId.subscribe((id) => {
      if (id) put(S.presetChips[id]?.name ?? id);
    });
    const off3 = playing.subscribe((p) => {
      put(p ? S.a11y.playingAnnounce : S.a11y.pausedAnnounce);
    });
    return () => {
      off1();
      off2();
      off3();
      window.clearTimeout(timer);
    };
  }, []);

  // ARIA tabs keyboard pattern (A-02): arrows move + activate, Home/End jump.
  const onTabKey = (e: KeyboardEvent): void => {
    const k = e.key;
    if (k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'Home' && k !== 'End') return;
    e.preventDefault();
    const idx = TABS.indexOf(active);
    let next = idx;
    if (k === 'ArrowRight') next = (idx + 1) % TABS.length;
    if (k === 'ArrowLeft') next = (idx - 1 + TABS.length) % TABS.length;
    if (k === 'Home') next = 0;
    if (k === 'End') next = TABS.length - 1;
    tab.value = TABS[next]!;
    document.getElementById(`tab-${TABS[next]}`)?.focus();
  };
  const [showStart, setShowStart] = useState(false);

  // First visit only (owner onboarding): show the start card, remember the
  // visit, and autoplay the animation unless the user prefers reduced motion.
  useEffect(() => {
    let visited = true;
    try {
      visited = !!window.localStorage.getItem('emlab.hasVisited');
    } catch {
      visited = true;
    }
    if (visited) return;
    try {
      window.localStorage.setItem('emlab.hasVisited', '1');
    } catch {
      /* storage unavailable: still show the card for this session */
    }
    setShowStart(true);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      playing.value = true;
      anim.playing = true; // the rAF loop reads anim.playing, not the signal
    }
  }, []);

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
      } else if (e.key === 'Escape' && helpOpenRef.current) {
        e.preventDefault();
        setHelpOpen(false);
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
      <a class="skip-link" href="#tabpanel">
        {S.a11y.skip}
      </a>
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
        {installEvt ? (
          <button
            type="button"
            class="iconbtn"
            aria-label={S.pwa.install}
            data-testid="install-button"
            onClick={() => {
              const p = installEvt.prompt();
              void p.then(() => installEvt.userChoice).then(() => setInstallEvt(null));
            }}
          >
            <IconInstall />
          </button>
        ) : null}
        <a
          class="iconbtn app-github"
          href="https://github.com/mmd-kad/em-virtual-lab-web"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={S.help.github}
          title={S.help.github}
          data-testid="github-link"
        >
          <IconGithub />
        </a>
        <button
          type="button"
          class="iconbtn"
          aria-label={S.help.button}
          data-testid="help-button"
          onClick={() => setHelpOpen(true)}
        >
          <IconHelp />
        </button>
        <ThemeToggle />
      </header>

      <ResultStrip />

      <nav class="tabs" role="tablist" aria-label={S.shell.nav} onKeyDown={onTabKey}>
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            data-testid={`tab-${id}`}
            aria-selected={active === id}
            tabIndex={active === id ? 0 : -1}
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
        {showStart ? (
          <section class="start-card" aria-label={S.start.title} data-testid="start-card">
            <h2>{S.start.title}</h2>
            <ol>
              <li>{S.start.step1}</li>
              <li>{S.start.step2}</li>
              <li>{S.start.step3}</li>
            </ol>
            <button type="button" class="btn primary" onClick={() => setShowStart(false)} data-testid="start-dismiss">
              {S.start.dismiss}
            </button>
          </section>
        ) : null}
        <div class="content" id="tabpanel" role="tabpanel" tabIndex={0} aria-labelledby={`tab-${active}`}>
          {active === 'animation' ? <AnimationTab /> : null}
          {active === 'media' ? (MediaTab ? <MediaTab /> : <p class="hint">{S.common.loading}</p>) : null}
          {active === 'standing' ? (StandingTab ? <StandingTab /> : <p class="hint">{S.common.loading}</p>) : null}
          {active === 'sweep' ? (SweepTab ? <SweepTab /> : <p class="hint">{S.common.loading}</p>) : null}
          {active === 'results' ? (ResultsTab ? <ResultsTab /> : <p class="hint">{S.common.loading}</p>) : null}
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
        <div
          class="controls-body"
          data-testid="controls"
          tabIndex={0}
          role="region"
          aria-label={S.shell.controls}
          inert={asSheet && snap === 'peek' ? true : undefined}
        >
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
      <div ref={liveRef} class="sr-only" aria-live="polite" aria-atomic="true" data-testid="live-region" />
      {helpOpen ? <HelpSheet onClose={() => setHelpOpen(false)} /> : null}
    </div>
  );
}
