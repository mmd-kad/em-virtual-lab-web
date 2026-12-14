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

// Offline shell. The app has no server-side state, so an immediate registration
// is all that is needed; the prompt UI is intentionally omitted.
registerSW({ immediate: true });
