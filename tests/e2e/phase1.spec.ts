/**
 * Phase 1 acceptance checks (plan §4 acceptance):
 *  - at 390x844 the header, the tabs, the E canvas and the Play button are visible
 *    without scrolling;
 *  - no horizontal scroll at any of the four widths;
 *  - every touch target is at least 44px tall on a phone;
 *  - the transport bar is not in the sidebar any more.
 */
import { expect, test } from '@playwright/test';

const TAB = '.tab, .navitem';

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
      await page.locator(TAB).first().waitFor();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });

    test('maps share one row from 720px up, stacked on a phone', async ({ page }) => {
      await page.goto('/');
      await page.locator('.map-e').waitFor();
      const [a, b] = [await page.locator('.map-e').boundingBox(), await page.locator('.map-h').boundingBox()];
      expect(a).not.toBeNull();
      expect(b).not.toBeNull();
      if (vp.width >= 720) {
        expect(Math.abs(a!.y - b!.y)).toBeLessThan(4);
        expect(b!.x).toBeGreaterThan(a!.x);
      } else {
        expect(b!.y).toBeGreaterThan(a!.y);
      }
    });

    test('transport lives with the canvases (wide) or in the sheet (compact)', async ({ page }) => {
      await page.goto('/');
      await page.locator('.map-e').waitFor();
      if (vp.width < 600) {
        // compact: the docked bar is gone; Play sits in the sheet peek
        await expect(page.locator('.anim-stage .transport')).toHaveCount(0);
        await expect(page.locator('.sheet .peek-play')).toHaveCount(1);
      } else {
        await expect(page.locator('.anim-stage .transport')).toHaveCount(1);
        await expect(page.locator('.sheet')).toHaveCount(0);
      }
    });
  });
}

test.describe('phone above the fold', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('header, result strip, E canvas and Play are visible without scrolling', async ({ page }) => {
    await page.goto('/');
    await page.locator('.map-e').waitFor();
    for (const sel of ['.appbar', '.summary', '.map-e', '.peek-play']) {
      const box = await page.locator(sel).first().boundingBox();
      expect(box, `${sel} missing`).not.toBeNull();
      expect(box!.y + box!.height, `${sel} below the fold`).toBeLessThanOrEqual(844);
    }
  });

  test('touch targets are at least 44px tall', async ({ page }) => {
    await page.goto('/');
    await page.locator('.map-e').waitFor();
    const heights = await page.evaluate(() => {
      const sel = '.btn, .tab, .tbtn, .chip, .toggle, .navitem, .segmented button, .strip-more, .sheet-handle';
      return [...document.querySelectorAll<HTMLElement>(sel)]
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ tag: el.className, h: el.getBoundingClientRect().height }));
    });
    expect(heights.length).toBeGreaterThan(5);
    for (const t of heights) expect(t.h, `${t.tag} is ${t.h}px`).toBeGreaterThanOrEqual(43.5);
  });

  test('controls come after the simulation in the DOM', async ({ page }) => {
    await page.goto('/');
    await page.locator('.map-e').waitFor();
    const order = await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll('.workarea, .sheet, .controls-panel, .bottomnav'));
      return nodes.map((n) => n.className.split(' ')[0]);
    });
    expect(order[0]).toBe('workarea');
  });
});
