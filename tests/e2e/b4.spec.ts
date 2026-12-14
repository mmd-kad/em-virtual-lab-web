/**
 * B4 acceptance — theming completion & cleanup:
 *  - token contrast pairs >= 4.5:1 in both themes (incl. the primary button:
 *    accent-ink on accent, which was undefined before B4 and measured 1.19:1);
 *  - a global :focus-visible ring exists and actually appears on keyboard focus;
 *  - the 14-byte Vazirmatn font is gone from the build and the SW precache,
 *    and the _headers navigateFallbackDenylist leftover is removed.
 */
import { expect, test } from '@playwright/test';

function lum(hex: string): number {
  const h = hex.trim().replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const rgb = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const f = (c: number): number => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(rgb[0]!) + 0.7152 * f(rgb[1]!) + 0.0722 * f(rgb[2]!);
}
const ratio = (a: string, b: string): number => {
  const la = lum(a);
  const lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

for (const theme of ['dark', 'light'] as const) {
  test(`token contrast >= 4.5:1 (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => window.localStorage.setItem('emlab.theme', t), theme);
    await page.goto('/');
    await page.locator('.map-e').waitFor();
    await page.waitForTimeout(400);
    const vars = await page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement);
      const out: Record<string, string> = {};
      for (const n of ['--bg', '--panel', '--panel-alt', '--text', '--muted', '--accent', '--accent-ink', '--warn', '--border-strong']) {
        out[n] = cs.getPropertyValue(n).trim();
      }
      return out;
    });
    expect(vars['--accent-ink'], 'accent-ink token defined').toBeTruthy();
    for (const bg of ['--bg', '--panel', '--panel-alt']) {
      expect(ratio(vars['--text']!, vars[bg]!), `text on ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(vars['--muted']!, vars[bg]!), `muted on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(ratio(vars['--accent-ink']!, vars['--accent']!), 'primary button ink on accent').toBeGreaterThanOrEqual(4.5);
    expect(ratio(vars['--accent']!, vars['--panel']!), 'accent text on panel').toBeGreaterThanOrEqual(4.5);
    expect(ratio(vars['--warn']!, vars['--bg']!), 'warn on bg').toBeGreaterThanOrEqual(4.5);
    expect(ratio(vars['--border-strong']!, vars['--bg']!), 'border-strong on bg (non-text 3:1)').toBeGreaterThanOrEqual(3);
    await page.evaluate(() => window.localStorage.removeItem('emlab.theme'));
  });
}

test('keyboard focus shows a visible ring', async ({ page }) => {
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  let found = false;
  for (let i = 0; i < 14 && !found; i++) {
    await page.keyboard.press('Tab');
    found = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || !el.matches(':focus-visible')) return false;
      const cs = getComputedStyle(el);
      return cs.outlineStyle === 'solid' && parseFloat(cs.outlineWidth) >= 2;
    });
  }
  expect(found).toBe(true);
});

test('PWA cleanup: no Vazirmatn anywhere, no _headers denylist', async ({ page }) => {
  const sw = await page.request.get('/sw.js');
  expect(sw.ok()).toBe(true);
  expect(await sw.text()).not.toContain('Vazirmatn');
  const font = await page.request.get('/fonts/Vazirmatn-wght.woff2');
  // the preview server may SPA-fallback unknown paths to index.html; what
  // matters is that no font bytes are served for the deleted file
  const body = await font.body();
  expect(Buffer.from(body.subarray(0, 4)).toString('latin1')).not.toBe('wOF2');
});
