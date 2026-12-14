/**
 * Compact bottom navigation (B1a): five items, icon + short label, >=48px. It is
 * always in the DOM and CSS hides it from 600px up, so the first paint is right
 * without a measurement.
 */
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import { tab, type TabId } from '../state/store';

export const ICONS: Record<TabId, JSX.Element> = {
  animation: (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 12c3-6 6 6 9 0s6-6 9 0" />
    </svg>
  ),
  media: (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  ),
  standing: (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 18c2-8 4 8 6 0s4 8 6 0 4 8 4 0" />
    </svg>
  ),
  sweep: (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20V8M10 20V4M16 20v-8M22 20v-4" />
    </svg>
  ),
  results: (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </svg>
  ),
};

const ORDER: TabId[] = ['animation', 'media', 'standing', 'sweep', 'results'];

export function BottomNav(): JSX.Element {
  const active = tab.value;
  // Same ARIA tabs pattern as the top tab strip (A-02): roving tabindex,
  // arrow/Home/End movement with automatic activation.
  const onKey = (e: KeyboardEvent): void => {
    const k = e.key;
    if (k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'Home' && k !== 'End') return;
    e.preventDefault();
    const idx = ORDER.indexOf(active);
    let next = idx;
    if (k === 'ArrowRight') next = (idx + 1) % ORDER.length;
    if (k === 'ArrowLeft') next = (idx - 1 + ORDER.length) % ORDER.length;
    if (k === 'Home') next = 0;
    if (k === 'End') next = ORDER.length - 1;
    tab.value = ORDER[next]!;
    document.getElementById(`navtab-${ORDER[next]}`)?.focus();
  };
  return (
    <nav class="bottomnav" role="tablist" aria-label={S.shell.nav} data-testid="bottom-nav" onKeyDown={onKey}>
      {ORDER.map((id) => (
        <button
          key={id}
          type="button"
          class={`navitem ${active === id ? 'is-active' : ''}`}
          role="tab"
          id={`navtab-${id}`}
          aria-selected={active === id}
          aria-controls="tabpanel"
          tabIndex={active === id ? 0 : -1}
          data-testid={`nav-${id}`}
          onClick={() => {
            tab.value = id;
          }}
        >
          {ICONS[id]}
          <span>{S.tabsShort[id]}</span>
        </button>
      ))}
    </nav>
  );
}
