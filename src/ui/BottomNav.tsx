/**
 * Compact bottom navigation (B1 §4): five items, icon + short label, at least
 * 48px tall, with the same semantics as the top tab strip. In phone landscape it
 * becomes a left icon rail (CSS only).
 */
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import { tab, type TabId } from '../state/store';

const ICONS: Record<TabId, JSX.Element> = {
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
  return (
    <nav class="bottomnav" aria-label={S.shell.nav} data-testid="bottom-nav">
      {ORDER.map((id) => (
        <button
          key={id}
          type="button"
          class={`navitem ${active === id ? 'is-active' : ''}`}
          aria-current={active === id ? 'page' : undefined}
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
