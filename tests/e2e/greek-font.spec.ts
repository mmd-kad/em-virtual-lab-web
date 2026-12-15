/**
 * Greek typeface (fix/greek-font): Greek codepoints render in Source Serif 4
 * (warmer, more calligraphic than STIX Two Text) while Latin keeps STIX.
 * Guards the @font-face unicode-range wiring and actual glyph coverage.
 */
import { expect, test } from '@playwright/test';

test('Source Serif 4 serves the Greek glyphs', async ({ page }) => {
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(600);
  const ok = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check('16px "Source Serif 4"', 'Γθλστρφημκω');
  });
  expect(ok).toBe(true);
  const stack = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--serif'));
  expect(stack).toContain('Source Serif 4');
});
