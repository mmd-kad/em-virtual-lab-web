/**
 * B1a acceptance (compact shell, CSS-first):
 *  - first screen at 320x568, 390x844, 430x932: app bar, result strip, field map
 *    (>=40% of the viewport), sheet peek and bottom nav, in both themes;
 *  - the sheet snaps peek -> half -> full without resizing the map;
 *  - the incidence slider and Play stay reachable with the keyboard open;
 *  - rotation keeps the layout valid and overflow-free;
 *  - landscape phone: usable map and a scrollable chip row (the rail is B1b).
 */
import { expect, test, type Page } from '@playwright/test';

const waitShell = async (page: Page): Promise<void> => {
  await page.locator('.map-e').waitFor();
};

const firstScreen = async (page: Page, w: number, h: number): Promise<void> => {
  const canvas = await page.locator('.map-e canvas.fieldmap-anim').boundingBox();
  expect(canvas, 'map canvas').not.toBeNull();
  expect(canvas!.height, `map height at ${w}x${h}`).toBeGreaterThanOrEqual(0.4 * h - 2);
  for (const sel of ['.appbar', '.summary', '.map-e', '.peek-row', '.bottomnav']) {
    const b = await page.locator(sel).first().boundingBox();
    expect(b, `${sel} missing at ${w}x${h}`).not.toBeNull();
    expect(b!.y + b!.height, `${sel} below the fold at ${w}x${h}`).toBeLessThanOrEqual(h + 1);
  }
};

for (const theme of ['dark', 'light'] as const) {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [430, 932],
  ] as const) {
    test(`first screen ${w}x${h} ${theme}`, async ({ page }) => {
      await page.addInitScript((t) => window.localStorage.setItem('emlab.theme', t), theme);
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/');
      await waitShell(page);
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(theme);
      await firstScreen(page, w, h);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(over, 'horizontal overflow').toBeLessThanOrEqual(1);
      await page.evaluate(() => window.localStorage.removeItem('emlab.theme'));
    });
  }
}

test('sheet snaps without resizing the map', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitShell(page);
  await page.waitForTimeout(400);
  const box = async (): Promise<{ w: number; h: number }> => {
    const b = await page.locator('.map-e canvas.fieldmap-anim').boundingBox();
    return { w: Math.round(b!.width), h: Math.round(b!.height) };
  };
  const peek = await box();
  const panel = page.locator('.controls-panel');
  for (const snap of ['half', 'full', 'peek'] as const) {
    await page.locator('.sheet-handle').click();
    await page.waitForTimeout(250);
    await expect(panel).toHaveAttribute('data-snap', snap === 'half' ? 'half' : snap === 'full' ? 'full' : 'peek');
    const now = await box();
    expect(now, `map resized while the sheet was ${snap}`).toEqual(peek);
  }
});

test('keyboard open keeps the slider and Play reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitShell(page);
  // emulated keyboard: the visual viewport shrinks (interactive-widget=resizes-content)
  await page.setViewportSize({ width: 390, height: 430 });
  await page.waitForTimeout(350);
  for (const sel of ['.peek-row', '.peek-theta input[type=range]', '.peek-play']) {
    const b = await page.locator(sel).first().boundingBox();
    expect(b, `${sel} not reachable with the keyboard open`).not.toBeNull();
    expect(b!.y + b!.height, `${sel} hidden behind the keyboard`).toBeLessThanOrEqual(430 + 1);
  }
  // first-visit autoplay (B2) means the initial state is playing; the click
  // must flip the toggle either way
  const before = await page.locator('.peek-play').getAttribute('aria-label');
  await page.locator('.peek-play').click();
  await expect(page.locator('.peek-play')).not.toHaveAttribute('aria-label', before ?? '');
});

test('rotation keeps the layout valid', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitShell(page);
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(400);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over, 'overflow after rotating to landscape').toBeLessThanOrEqual(1);
  const canvas = await page.locator('.map-e canvas.fieldmap-anim').boundingBox();
  expect(canvas!.height, 'landscape map height').toBeGreaterThanOrEqual(250);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test('landscape phone: chips scroll instead of overflowing', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await waitShell(page);
  await page.waitForTimeout(300);
  // the rail drawer starts closed (display:none now) — open it to measure the chips row
  await page.locator('[data-testid=drawer-toggle]').click();
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const c = document.querySelector<HTMLElement>('.chips');
    if (!c) return null;
    return { scroll: c.scrollWidth, client: c.clientWidth, overflowX: getComputedStyle(c).overflowX };
  });
  expect(info).not.toBeNull();
  expect(info!.overflowX).toMatch(/auto|scroll/);
  expect(info!.scroll).toBeGreaterThan(info!.client);
});

test('wide shells: the panel is a column and the nav is gone', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await waitShell(page);
  await expect(page.locator('.bottomnav')).toBeHidden();
  const w = await page.locator('.controls-panel').evaluate((el) => el.getBoundingClientRect().width);
  expect(w).toBeGreaterThanOrEqual(300);
  const box = await page.locator('.map-e canvas.fieldmap-anim').boundingBox();
  expect(box!.height).toBeGreaterThan(200);
});
