/**
 * Accessibility gate (plan §5 acceptance and §9): axe-core over the five tabs in
 * both themes at a phone and a desktop width. Fails on any serious or critical
 * violation; moderate/minor findings are printed so they stay visible in the log.
 */
import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const AXE_PATH = require.resolve('axe-core/axe.min.js');

const CASES = [
  { width: 390, height: 844, mobile: true, label: 'phone' },
  { width: 1440, height: 900, mobile: false, label: 'desktop' },
];
const THEMES = ['dark', 'light'] as const;

for (const c of CASES) {
  for (const theme of THEMES) {
    test.describe(`${c.label} / ${theme}`, () => {
      test.use({ viewport: { width: c.width, height: c.height }, isMobile: c.mobile, hasTouch: c.mobile });

      test(`no serious accessibility violations (${c.label}, ${theme})`, async ({ page }) => {
        await page.addInitScript((t) => window.localStorage.setItem('emlab.theme', t), theme);
        await page.goto('/');
        await page.locator('.tab:visible, .navitem:visible').first().waitFor();
        await page.addScriptTag({ path: AXE_PATH });

        for (let i = 0; i < 5; i++) {
          await page.locator('.tab:visible, .navitem:visible').nth(i).click();
          await page.waitForTimeout(250);
          const results = await page.evaluate(async () => {
            // @ts-expect-error axe is injected at runtime
            const r = await window.axe.run(document, { resultTypes: ['violations'] });
            type AxeNode = { target: string[]; any: Array<{ message?: string }> };
            return (r.violations as Array<{ id: string; impact: string | null; nodes: AxeNode[] }>).map((v) => ({
              id: v.id,
              impact: v.impact,
              nodes: v.nodes.length,
              where: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
              why: v.nodes.slice(0, 2).map((n) => (n.any[0]?.message ?? '').slice(0, 160)),
            }));
          });
          const serious = results.filter((v) => v.impact === 'serious' || v.impact === 'critical');
          const other = results.filter((v) => !serious.includes(v));
          if (other.length) console.log(`[axe] ${c.label}/${theme} tab ${i} minor:`, JSON.stringify(other));
          expect(serious, `serious/critical violations on tab ${i}: ${JSON.stringify(serious)}`).toEqual([]);
        }
      });
    });
  }
}
