/// <reference types="vite-plugin-pwa/client" />
/**
 * Entry point. Everything runs in the browser: the physics core is plain
 * TypeScript with no network dependency, so the Worker only serves static
 * assets (wrangler.jsonc -> assets ./dist).
 */
import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './ui/App';
import './app.css';

const host = document.getElementById('app');
if (host) render(<App />, host);

// Offline shell. The app has no server-side state, so an immediate registration
// is all that is needed; the prompt UI is intentionally omitted.
registerSW({ immediate: true });