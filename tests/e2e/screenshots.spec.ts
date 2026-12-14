/**
 * Phase-gate screenshots: every tab at the four widths from plan §9, in BOTH
 * themes (the theme is stored under the one sanctioned localStorage key, so a
 * pre-navigation init script is enough to pick it).
 * Output goes to test-results/shots/ (git-ignored).
 */
import { test } from '@playwright/test';

const VIEWPORTS = [
  { name: '390x844', width: 390, height: 844, dpr: 2, mobile: true },
  { name: '834x1112', width: 834, height: 1112, dpr: 2, mobile: true },
  { name: '1440x900', width: 1440, height: 900, dpr: 1, mobile: false },
  { name: '1920x1080', width: 1920, height: 1080, dpr: 1, mobile: false },
];

const TABS = ['animation', 'media', 'standing', 'sweep', 'results'];
const THEMES = ['dark', 'light'] as const;

for (const vp of VIEWPORTS) {
  for (const theme of THEMES) {
    test.describe(`${vp.name} · ${theme}`, () => {
      test.use({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.dpr,
        isMobile: vp.mobile,
        hasTouch: vp.mobile,
      });

      test(`all tabs @ ${vp.name} ${theme}`, async ({ page }) => {
        await page.addInitScript((t) => window.localStorage.setItem('emlab.theme', t), theme);
        await page.goto('/');
        await page.locator('.tab:visible, .navitem:visible').first().waitFor();
        // the picker must be applied before the first paint
        await page.waitForFunction((t) => document.documentElement.dataset.theme === t, theme);
        for (let i = 0; i < TABS.length; i++) {
          await page.locator('.tab:visible, .navitem:visible').nth(i).click();
          await page.waitForTimeout(400);
          await page.screenshot({
            path: `test-results/shots/${vp.name}-${theme}-${i + 1}-${TABS[i]}.png`,
            fullPage: vp.mobile,
          });
        }
      });
    });
  }
}
