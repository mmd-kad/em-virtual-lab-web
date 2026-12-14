/// <reference types="vite-plugin-pwa/client" />
/**
 * Entry point. Everything runs in the browser: the physics core is plain
 * TypeScript with no network dependency, so the Worker only serves static
 * assets (wrangler.jsonc -> assets ./dist).
 *
 * Phase 2/B1: the self-hosted STIX Two Text faces are preloaded from index.html (a build
 * hook in vite.config.ts injects the hashed URLs), the stored theme is
 * applied before the first canvas paint, and the canvases repaint once the font
 * has actually loaded (otherwise the first frames would use the fallback serif).
 */
import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './ui/App';
import { S } from './i18n/en';
import { applyTheme, watchSystemTheme } from './state/theme';
import { requestRedraw } from './state/store';
import './app.css';
import './styles/fonts.css';
import './styles/typography.css';

applyTheme();
watchSystemTheme();

const host = document.getElementById('app');
if (host) render(<App />, host);

// First paint may have used the fallback serif: repaint the canvases once STIX is in.
void document.fonts?.ready.then(() => requestRedraw());

// Offline shell + update prompt (B6): a waiting service worker surfaces a
// toast with Reload; first install shows a one-time offline-ready note.
let swToastTimer = 0;
function showSwToast(kind: 'update' | 'ready'): void {
  document.querySelector('.sw-toast')?.remove();
  const el = document.createElement('div');
  el.className = 'sw-toast';
  el.setAttribute('role', 'alert');
  el.setAttribute('data-testid', 'sw-toast');
  const msg = document.createElement('span');
  msg.textContent = kind === 'update' ? S.pwa.updateAvailable : S.pwa.ready;
  el.append(msg);
  if (kind === 'update') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn primary';
    b.textContent = S.pwa.reload;
    b.addEventListener('click', () => {
      void updateSW(true);
    });
    el.append(b);
  }
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'iconbtn';
  x.setAttribute('aria-label', S.pwa.dismiss);
  x.textContent = '×';
  x.addEventListener('click', () => el.remove());
  el.append(x);
  document.body.append(el);
  window.clearTimeout(swToastTimer);
  if (kind === 'ready') swToastTimer = window.setTimeout(() => el.remove(), 6000);
}

let updateSW: (reloadPage?: boolean) => Promise<void> = async () => {};
updateSW = registerSW({
  immediate: true,
  onNeedRefresh: () => showSwToast('update'),
  onOfflineReady: () => showSwToast('ready'),
});

// Manual re-show hook (support/testing): dispatch
//   window.dispatchEvent(new CustomEvent('emlab:sw-toast', { detail: 'ready' }))
window.addEventListener('emlab:sw-toast', (e) => {
  const d = (e as CustomEvent<string>).detail;
  showSwToast(d === 'ready' ? 'ready' : 'update');
});
