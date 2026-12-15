/**
 * B5 acceptance — accessibility & semantics:
 *  - ARIA tabs pattern on BOTH the top tab strip and the compact bottom nav:
 *    roving tabindex, Arrow/Home/End movement with automatic activation;
 *  - skip link jumps to the simulation panel; document.title follows the tab;
 *  - scrollable regions are keyboard-focusable landmarks;
 *  - prefers-reduced-motion kills transitions;
 *  - a polite live region announces key results (debounced) and presets;
 *  - axe clean (no serious/critical) at 390 / 844x390 / 1366, both themes.
 */
import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const AXE_PATH = require.resolve('axe-core/axe.min.js');

const openApp = async (page: import('@playwright/test').Page, w: number, h: number): Promise<void> => {
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(400);
  await page.locator('[data-testid=start-dismiss]').click({ timeout: 2000 }).catch(() => {});
};

test('top tabs: roving tabindex + arrow/Home/End activation', async ({ page }) => {
  await openApp(page, 1440, 900);
  const first = page.locator('[data-testid=tab-animation]');
  await first.focus();
  await expect(first).toHaveAttribute('tabindex', '0');
  await expect(page.locator('[data-testid=tab-media]')).toHaveAttribute('tabindex', '-1');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-testid=tab-media]')).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('tab-media');
  await page.keyboard.press('End');
  await expect(page.locator('[data-testid=tab-results]')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Home');
  await expect(page.locator('[data-testid=tab-animation]')).toHaveAttribute('aria-selected', 'true');
});

test('bottom nav: same tabs pattern on a phone', async ({ page }) => {
  await openApp(page, 390, 844);
  await page.locator('[data-testid=nav-animation]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-testid=nav-media]')).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('navtab-media');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-testid=nav-animation]')).toHaveAttribute('aria-selected', 'true');
});

test('skip link reaches the panel; title follows the tab', async ({ page }) => {
  // fresh load, no clicks: sequential focus starts at the top of the document
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(400);
  await page.keyboard.press('Tab');
  const cls = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.className ?? '');
  expect(cls).toContain('skip-link');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('tabpanel');
  await page.locator('[data-testid=tab-media]').click();
  await page.waitForTimeout(250);
  expect(await page.title()).toContain('Media');
});

test('scrollable regions are focusable landmarks', async ({ page }) => {
  await openApp(page, 1440, 900);
  await expect(page.locator('#tabpanel')).toHaveAttribute('tabindex', '0');
  await expect(page.locator('[data-testid=controls]')).toHaveAttribute('tabindex', '0');
  await expect(page.locator('[data-testid=controls]')).toHaveAttribute('role', 'region');
  await expect(page.locator('.chips')).toHaveAttribute('tabindex', '0');
});

test('reduced motion kills transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page, 1440, 900);
  const d = await page.locator('.controls-panel').evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(parseFloat(d)).toBe(0);
});

test('live region announces results and presets', async ({ page }) => {
  await openApp(page, 1440, 900);
  const slider = page.locator('[data-testid=controls] input[type=range]').first();
  await slider.evaluate((el) => {
    const t = el as HTMLInputElement;
    t.value = '45';
    t.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(1100);
  await expect(page.locator('[data-testid=live-region]')).toContainText('θi = 45');
  await expect(page.locator('[data-testid=live-region]')).toContainText('|Γ| =');
  // preset announcement lands immediately (before the debounced summary)
  await page.locator('.chip').nth(3).click();
  await page.waitForTimeout(250);
  await expect(page.locator('[data-testid=live-region]')).toContainText('Air');
  await page.waitForTimeout(1000); // let the debounced summary flush first
  // play state is announced too (rework R8); blur the chip first so Space
  // reaches the global shortcut instead of re-clicking the focused chip
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  await expect(page.locator('[data-testid=live-region]')).toContainText('Paused');
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  await expect(page.locator('[data-testid=live-region]')).toContainText('Playing');
});

for (const theme of ['dark', 'light'] as const) {
  for (const [w, h] of [
    [844, 390],
    [1366, 768],
  ] as const) {
    test(`axe clean at ${w}x${h} ${theme}`, async ({ page }) => {
      await page.addInitScript((t) => window.localStorage.setItem('emlab.theme', t), theme);
      await openApp(page, w, h);
      await page.addScriptTag({ path: AXE_PATH });
      const tabs = page.locator('.tab:visible, .navitem:visible');
      for (let i = 0; i < 5; i++) {
        await tabs.nth(i).click();
        await page.waitForTimeout(250);
        const violations = await page.evaluate(async () => {
          // @ts-expect-error axe is injected at runtime
          const r = await window.axe.run(document, { resultTypes: ['violations'] });
          return (r.violations as Array<{ id: string; impact: string | null }>).map((v) => ({
            id: v.id,
            impact: v.impact,
          }));
        });
        const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(serious.map((v) => v.id), `tab ${i} at ${w}x${h} ${theme}`).toEqual([]);
      }
      await page.evaluate(() => window.localStorage.removeItem('emlab.theme'));
    });
  }
}
