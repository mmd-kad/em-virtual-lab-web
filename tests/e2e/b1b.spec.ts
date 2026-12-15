/**
 * B1b acceptance: medium drawer, landscape rail, expanded fill.
 *  - medium (600-1023): controls are an overlay drawer on the inline end,
 *    open by default from 720px, closed below it; toggle/scrim/Esc close it;
 *  - landscape phone (844x390): left icon rail (<=64px), map >=250px tall,
 *    300px drawer;
 *  - expanded (>=1024): maps fill the available height (L-04 re-measure:
 *    was 245px @1024x768 and 303px @1440x900), transport always visible,
 *    no inner scroll on the Animation tab; app bar is one row.
 */
import { expect, test, type Page } from '@playwright/test';

const openDrawer = async (page: Page): Promise<void> => {
  await expect(page.locator('.controls-panel')).toHaveAttribute('data-open', 'true');
};

test('landscape phone: rail, map height and 300px drawer', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(400);

  const tabs = await page.locator('.tabs').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { w: r.width, dir: getComputedStyle(el).flexDirection, h: r.height };
  });
  expect(tabs.dir).toBe('column');
  expect(tabs.w).toBeLessThanOrEqual(64);
  expect(tabs.h).toBeGreaterThan(300); // the rail spans the full height

  const map = await page.locator('.map-e canvas.fieldmap-anim').boundingBox();
  expect(map!.height, 'landscape map height').toBeGreaterThanOrEqual(250);

  // drawer starts closed in the rail (map priority), toggle opens 300px
  await expect(page.locator('.controls-panel')).toHaveAttribute('data-open', 'false');
  await page.locator('[data-testid=drawer-toggle]').click();
  await page.waitForTimeout(400);
  await openDrawer(page);
  const panel = await page.locator('.controls-panel').boundingBox();
  expect(Math.round(panel!.width)).toBe(300);
  expect(Math.round(panel!.x + panel!.width)).toBe(844);

  // Escape closes it again
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await expect(page.locator('.controls-panel')).toHaveAttribute('data-open', 'false');
});

test('medium: drawer takes layout space beside the content', async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 1112 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(400);
  await openDrawer(page); // open by default from 720px

  const info = await page.evaluate(() => {
    const panel = document.querySelector('.controls-panel') as HTMLElement;
    const content = document.querySelector('.content') as HTMLElement;
    const cs = getComputedStyle(panel);
    return {
      pos: cs.position,
      panelW: Math.round(panel.getBoundingClientRect().width),
      contentW: Math.round(content.getBoundingClientRect().width),
      vw: innerWidth,
    };
  });
  expect(info.pos).toBe('static'); // layout space, never an overlay (reviewer item 1)
  expect(info.panelW).toBeGreaterThanOrEqual(300);
  // the content column shrinks by the drawer width instead of sliding under it
  expect(info.contentW).toBeLessThanOrEqual(info.vw - 300);
  expect(info.contentW).toBeGreaterThanOrEqual(info.vw - 380);

  // tab clicks still work with the drawer open, and the toggle closes it
  await page.locator('[data-testid=tab-media]').click();
  await expect(page.locator('[data-testid=tab-media]')).toHaveAttribute('aria-selected', 'true');
  await page.locator('[data-testid=drawer-toggle]').click();
  await page.waitForTimeout(400);
  await expect(page.locator('.controls-panel')).toHaveAttribute('data-open', 'false');
});

test('medium below 720px: drawer starts closed', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 1000 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(400);
  await expect(page.locator('.controls-panel')).toHaveAttribute('data-open', 'false');
  await page.locator('[data-testid=drawer-toggle]').click();
  await page.waitForTimeout(400);
  await openDrawer(page);
});

for (const [w, h, minMap] of [
  [1024, 768, 330],
  [1440, 900, 450],
  [1920, 1080, 600],
] as const) {
  test(`expanded ${w}x${h}: maps fill the height, transport docked`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.locator('.map-e').waitFor();
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)?.getBoundingClientRect();
      const content = document.querySelector('.content') as HTMLElement | null;
      return {
        mapH: r('.map-e canvas.fieldmap-anim')?.height ?? -1,
        transportBottom: r('.anim-stage .transport')?.bottom ?? -1,
        appbarH: r('.appbar')?.height ?? -1,
        contentScroll: content ? content.scrollHeight - content.clientHeight : -1,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(m.mapH, `map height at ${w}x${h}`).toBeGreaterThanOrEqual(minMap);
    expect(m.transportBottom, 'transport visible without scrolling').toBeLessThanOrEqual(h);
    expect(m.appbarH, 'app bar is one row').toBeLessThanOrEqual(72);
    expect(m.contentScroll, 'no inner scroll on the Animation tab').toBeLessThanOrEqual(1);
    expect(m.overflow).toBeLessThanOrEqual(1);
  });
}
