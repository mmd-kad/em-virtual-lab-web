/**
 * Playwright configuration for the acceptance screenshots (plan §9).
 *
 * The browser binaries are not installed on this machine, but Microsoft Edge is,
 * so the projects run on `channel: 'msedge'` — no extra download, same Chromium
 * engine. Set PW_CHANNEL=chromium (after `npx playwright install chromium`) on a
 * machine without Edge.
 */
import { defineConfig } from '@playwright/test';

const channel = (process.env.PW_CHANNEL ?? 'msedge') as 'msedge' | 'chromium';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    channel: channel === 'msedge' ? 'msedge' : undefined,
    headless: true,
    trace: 'off',
  },
  webServer: {
    // --host 127.0.0.1 matters: vite preview otherwise binds [::1] only and the
    // readiness probe on 127.0.0.1 never answers.
    command: 'npm run preview -- --port 4173 --strictPort --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 90_000,
  },
});
