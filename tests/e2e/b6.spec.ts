/**
 * B6 acceptance — PWA, performance & state:
 *  - initial JS <= 40 KB gzip and no KaTeX modulepreload (P-01);
 *  - KaTeX chunk is not fetched until the Results tab first opens, then
 *    formulas render; tab chunks load on first activation;
 *  - service-worker toasts show for update/ready and dismiss;
 *  - install button appears only when beforeinstallprompt fires;
 *  - last tab persists; localStorage holds ONLY theme/lastTab/hasVisited.
 */
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

test('initial JS budget and no eager KaTeX', async ({ page }) => {
  const seen: string[] = [];
  page.on('response', (r) => seen.push(r.url()));
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(600);
  expect(seen.some((u) => u.includes('katex'))).toBe(false);

  const html = await (await page.request.get('/')).text();
  expect(html).not.toContain('modulepreload');
  const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]!);
  let total = 0;
  for (const s of srcs) {
    const buf = await (await page.request.get(s)).body();
    total += gzipSync(buf).length;
  }
  expect(total).toBeLessThanOrEqual(40 * 1024);
});

test('results tab lazy-loads KaTeX and renders formulas', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.locator('[data-testid=start-dismiss]').click({ timeout: 2000 }).catch(() => {});
  await page.locator('[data-testid=tab-results]').click();
  await page.locator('.katex').first().waitFor({ timeout: 15000 });
  await expect(page.locator('.katex').first()).toBeVisible();
});

test('service worker toasts show and dismiss', async ({ page }) => {
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  // let the real onOfflineReady toast fire/settle first so it cannot replace ours
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('emlab:sw-toast', { detail: 'update' })));
  const toast = page.locator('[data-testid=sw-toast]');
  await expect(toast).toBeVisible();
  await expect(toast).toContainText('New version available');
  await toast.locator('button').last().click(); // dismiss (×)
  await expect(toast).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('emlab:sw-toast', { detail: 'ready' })));
  await expect(page.locator('[data-testid=sw-toast]')).toContainText('Ready to work offline');
});

test('install button only appears on beforeinstallprompt', async ({ page }) => {
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await expect(page.locator('[data-testid=install-button]')).toHaveCount(0);
  await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__prompted = false;
    const ev = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    };
    ev.preventDefault = () => {};
    ev.prompt = async () => {
      w.__prompted = true;
    };
    ev.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(ev);
  });
  await expect(page.locator('[data-testid=install-button]')).toBeVisible();
  await page.locator('[data-testid=install-button]').click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as Record<string, unknown>).__prompted)).toBe(true);
});

test('last tab persists; storage holds only the sanctioned keys', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.locator('[data-testid=start-dismiss]').click({ timeout: 2000 }).catch(() => {});
  await page.locator('[data-testid=tab-media]').click();
  await page.waitForTimeout(300);
  await page.reload();
  await page.locator('[data-testid=tab-media]').waitFor();
  await page.waitForTimeout(500);
  await expect(page.locator('[data-testid=tab-media]')).toHaveAttribute('aria-selected', 'true');
  const keys = await page.evaluate(() => Object.keys(window.localStorage));
  for (const k of keys) expect(['emlab.theme', 'emlab.lastTab', 'emlab.hasVisited']).toContain(k);
});
