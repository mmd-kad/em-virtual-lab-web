/**
 * Phase 1 acceptance checks (plan §4 acceptance):
 *  - at 390x844 the header, the tabs, the E canvas and the Play button are visible
 *    without scrolling;
 *  - no horizontal scroll at any of the four widths;
 *  - every touch target is at least 44px tall on a phone;
 *  - the transport bar is not in the sidebar any more.
 */
import { expect, test } from '@playwright/test';

const WIDTHS = [
  { name: '390x844', width: 390, height: 844, mobile: true },
  { name: '834x1112', width: 834, height: 1112, mobile: true },
  { name: '1440x900', width: 1440, height: 900, mobile: false },
  { name: '1920x1080', width: 1920, height: 1080, mobile: false },
];

for (const vp of WIDTHS) {
  test.describe(`layout ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });

    test('no horizontal scroll', async ({ page }) => {
      await page.goto('/');
      await page.locator('.tab:visible, .navitem:visible').first().waitFor();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });

    test('maps share one row from 720px up, stacked on a phone', async ({ page }) => {
      await page.goto('/');
      await page.locator('.map-e').waitFor();
      const [a, b] = [await page.locator('.map-e').boundingBox(), await page.locator('.map-h').boundingBox()];
      expect(a).not.toBeNull();
      expect(b).not.toBeNull();
      // two maps need >=560px of *content*, which is what the container query
      // measures (the sidebar takes 320-340px on wide shells)
      const contentW = await page.locator('.content').evaluate((el) => el.getBoundingClientRect().width);
      if (contentW >= 560) {
        expect(Math.abs(a!.y - b!.y), `content ${contentW}px`).toBeLessThan(4);
        expect(b!.x).toBeGreaterThan(a!.x);
      } else {
        expect(b!.y).toBeGreaterThan(a!.y);
      }
    });

    test('transport lives with the canvases, not in the sidebar', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('.anim-stage .transport')).toHaveCount(1);
      await expect(page.locator('.sidebar .transport')).toHaveCount(0);
    });
  });
}

test.describe('phone above the fold', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('header, tabs, E canvas and Play are visible without scrolling', async ({ page }) => {
    await page.goto('/');
    await page.locator('.tab:visible, .navitem:visible').first().waitFor();
    for (const sel of ['.appbar', '.summary', '.map-e', '.peek-play']) {
      const box = await page.locator(sel).first().boundingBox();
      expect(box, `${sel} missing`).not.toBeNull();
      expect(box!.y + box!.height, `${sel} below the fold`).toBeLessThanOrEqual(844);
    }
  });

  test('touch targets are at least 44px tall', async ({ page }) => {
    await page.goto('/');
    await page.locator('.tab:visible, .navitem:visible').first().waitFor();
    await page.locator('.tab:visible, .navitem:visible').first().click();
    const heights = await page.evaluate(() => {
      // NOTE: no ':visible' here — that is a Playwright pseudo-class and native
      // querySelectorAll rejects it. Visibility is filtered by the rect instead.
      const sel = '.btn, .tab, .tbtn, .chip, .toggle, .navitem, .segmented button, .strip-more';
      return [...document.querySelectorAll<HTMLElement>(sel)]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
        })
        .map((el) => ({ tag: el.className, h: el.getBoundingClientRect().height }));
    });
    expect(heights.length).toBeGreaterThan(5);
    for (const t of heights) expect(t.h, `${t.tag} is ${t.h}px`).toBeGreaterThanOrEqual(43.5);
  });

  test('sidebar controls come after the simulation', async ({ page }) => {
    await page.goto('/');
    await page.locator('.tab:visible, .navitem:visible').first().waitFor();
    // DOM order is the contract (screen-reader order: simulation first, controls
    // after it); the panel is then also visually a sheet above the bottom nav.
    const inOrder = await page.evaluate(() => {
      const area = document.querySelector('.workarea');
      const panel = document.querySelector('.controls-panel');
      return !!area && !!panel && !!(area.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(inOrder).toBe(true);
    const areaY = (await page.locator('.workarea').boundingBox())!.y;
    const panelY = (await page.locator('.controls-panel').boundingBox())!.y;
    expect(panelY).toBeGreaterThanOrEqual(areaY);
  });
});
