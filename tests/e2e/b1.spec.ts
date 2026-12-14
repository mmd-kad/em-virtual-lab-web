/**
 * B1 regression specs (master plan Appendix B): overflow, clipped chart titles,
 * table overflow, compact stacking, colour-bar clipping, summary formatting and
 * the theme round-trip. These encode the user-reported bugs (U4a/U4c/U4d/U4e) so a
 * later refactor cannot reintroduce them.
 */
import { expect, test, type Page } from '@playwright/test';

/** The shell replaces the tab strip with a bottom nav on compact widths. */
const TAB = '.tab, .navitem';
const waitShell = async (page: Page): Promise<void> => {
  await page.locator(TAB).first().waitFor();
};
const openTab = async (page: Page, i: number): Promise<void> => {
  await page.locator(TAB).nth(i).click();
  await page.waitForTimeout(200);
};

const WIDTHS = [320, 390, 768, 1366, 1920];
const TABS = 5;

async function canvasInk(
  page: import('@playwright/test').Page,
  selector: string,
  fn: 'topRows' | 'rightColumns' | 'band',
): Promise<number[]> {
  return page.evaluate(
    ({ sel, f }) => {
      const out: number[] = [];
      for (const c of Array.from(document.querySelectorAll<HTMLCanvasElement>(sel))) {
        if (c.style.visibility === 'hidden' || !c.width) continue;
        const ctx = c.getContext('2d');
        if (!ctx) continue;
        const W = c.width;
        const H = c.height;
        const d = ctx.getImageData(0, 0, W, H).data;
        const bg = [d[0]!, d[1]!, d[2]!];
        const ink = (x: number, y: number): boolean => {
          const i = (y * W + x) * 4;
          return Math.abs(d[i]! - bg[0]!) > 12 || Math.abs(d[i + 1]! - bg[1]!) > 12 || Math.abs(d[i + 2]! - bg[2]!) > 12;
        };
        let n = 0;
        if (f === 'topRows') {
          for (let y = 0; y < 2; y++) for (let x = 0; x < W; x++) if (ink(x, y)) n++;
        } else if (f === 'rightColumns') {
          for (let y = 0; y < H; y++) for (let x = W - 4; x < W; x++) if (ink(x, y)) n++;
        } else {
          const dpr = window.devicePixelRatio || 1;
          for (let y = 2; y < Math.round(26 * dpr); y++) for (let x = 0; x < W; x++) if (ink(x, y)) n++;
        }
        out.push(n);
      }
      return out;
    },
    { sel: selector, f: fn },
  );
}

test.describe('B-1 no horizontal overflow', () => {
  for (const w of WIDTHS) {
    test(`no horizontal scroll at ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 844 });
      await page.goto('/');
      await waitShell(page);
      for (let i = 0; i < TABS; i++) {
        await openTab(page, i);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(over, `tab ${i} at ${w}px`).toBeLessThanOrEqual(1);
      }
    });
  }
});

test.describe('B-2 chart titles are not clipped', () => {
  for (const w of [390, 1440]) {
    test(`standing and sweep titles fully visible at ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto('/');
      await waitShell(page);
      for (const [tabIndex, label] of [
        [2, 'standing'],
        [3, 'sweep'],
      ] as const) {
        await openTab(page, tabIndex);
        await page.waitForTimeout(300);
        const top = await canvasInk(page, '.content canvas', 'topRows');
        const band = await canvasInk(page, '.content canvas', 'band');
        expect(top.length, label).toBeGreaterThan(0);
        for (let i = 0; i < top.length; i++) {
          expect(top[i], `${label} chart ${i}: ink in the first two rows (title cut)`).toBe(0);
          expect(band[i], `${label} chart ${i}: no title text drawn`).toBeGreaterThan(0);
        }
      }
    });
  }
});

test.describe('B-3 / B-4 compact layout', () => {
  test('extrema table fits its card and charts stack at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await waitShell(page);
    await openTab(page, 2);
    await page.waitForTimeout(350);
    const table = await page.evaluate(() => {
      const t = document.querySelector('.table');
      if (!t) return null;
      const body = t.closest('.card-body');
      return { scroll: t.scrollWidth, client: t.clientWidth, card: body ? body.clientWidth : 0 };
    });
    expect(table).not.toBeNull();
    expect(table!.scroll).toBeLessThanOrEqual(table!.card + 1);

    const tops = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.plot')).map((p) => Math.round(p.getBoundingClientRect().top)),
    );
    expect(tops.length).toBeGreaterThan(1);
    for (let i = 1; i < tops.length; i++) expect(tops[i], 'charts stack on a phone').toBeGreaterThan(tops[i - 1]!);
  });

  test('charts sit two-up from the tablet width', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto('/');
    await openTab(page, 2);
    await page.waitForTimeout(300);
    const tops = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.plot')).map((p) => Math.round(p.getBoundingClientRect().top)),
    );
    expect(tops[0]).toBe(tops[1]);
  });
});

test.describe('B-7 colour bars are never clipped', () => {
  test('no ink in the last four canvas columns (E and H maps)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await waitShell(page);
    await page.waitForTimeout(400);
    const right = await canvasInk(page, 'canvas.fieldmap', 'rightColumns');
    expect(right.length).toBe(2);
    for (const n of right) expect(n).toBe(0);
  });
});

test.describe('B-10 summary formatting', () => {
  test('four significant digits and a readable frequency in both themes', async ({ page }) => {
    for (const theme of ['dark', 'light'] as const) {
      await page.addInitScript((t) => window.localStorage.setItem('emlab.theme', t), theme);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/');
      await page.locator('.summary').waitFor();
      const txt = (await page.locator('.summary').textContent()) ?? '';
      expect(txt).toContain('GHz');
      expect(txt).not.toMatch(/e\+?9|1e9/);
      expect(txt).not.toMatch(/\d\.\d{5,}/);
      await page.evaluate(() => window.localStorage.removeItem('emlab.theme'));
    }
  });
});

test.describe('B-14 theme round-trip', () => {
  test('toggle switches the palette, keeps state and persists', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.locator('.theme-toggle').waitFor();
    const before = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.getByRole('button', { name: 'Light' }).click();
    await page.waitForTimeout(250);
    const after = await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
      stored: window.localStorage.getItem('emlab.theme'),
      meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
    }));
    expect(after.theme).toBe('light');
    expect(after.bg.toLowerCase()).toBe('#f5f7fa');
    expect(after.stored).toBe('light');
    expect(after.meta?.toLowerCase()).toBe('#f5f7fa');
    await page.reload();
    await page.locator('.theme-toggle').waitFor();
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
    expect(before === 'light' || before === 'dark').toBe(true);
    await page.evaluate(() => window.localStorage.removeItem('emlab.theme'));
  });
});

test.describe('B-5 first screen in compact', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
  ] as const) {
    test(`map >=40% of the viewport and controls reachable at ${w}x${h}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/');
      await page.locator('.map-e').waitFor();
      await page.waitForTimeout(350);

      const canvasBox = await page.locator('.map-e canvas').boundingBox();
      expect(canvasBox).not.toBeNull();
      expect(canvasBox!.height, 'field map height').toBeGreaterThanOrEqual(0.4 * h - 2);

      for (const sel of ['.appbar', '.summary', '.map-e', '.sheet .peek-row', '.bottomnav']) {
        const b = await page.locator(sel).first().boundingBox();
        expect(b, `${sel} missing`).not.toBeNull();
        expect(b!.y + b!.height, `${sel} below the fold`).toBeLessThanOrEqual(h + 1);
      }

      // Play works from the peek without scrolling
      await page.locator('.peek-play').click();
      await expect(page.locator('.peek-play')).toHaveAttribute('aria-label', /pause/i);
      await page.locator('.peek-play').click();

      // the incidence slider is the first control in the peek
      await expect(page.locator('.peek-theta input[type=range]')).toBeVisible();
    });
  }

  test('landscape phone shows the rail and a usable map', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await page.locator('.map-e').waitFor();
    await page.waitForTimeout(350);
    const canvasBox = await page.locator('.map-e canvas').boundingBox();
    expect(canvasBox).not.toBeNull();
    expect(canvasBox!.height, 'landscape map height').toBeGreaterThanOrEqual(250);
    const nav = await page.locator('.bottomnav').boundingBox();
    expect(nav).not.toBeNull();
    expect(nav!.width, 'nav becomes a rail').toBeLessThan(80);
  });

  test('the sheet snaps peek -> half -> full and back', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const sheet = page.locator('.sheet');
    await expect(sheet).toHaveAttribute('data-snap', 'peek');
    await page.locator('.sheet-handle').click();
    await expect(sheet).toHaveAttribute('data-snap', 'half');
    await expect(page.locator('.sheet-body')).not.toHaveAttribute('inert', /.*/);
    await page.locator('.sheet-handle').click();
    await expect(sheet).toHaveAttribute('data-snap', 'full');
    await page.locator('.sheet-handle').click();
    await expect(sheet).toHaveAttribute('data-snap', 'peek');
  });

  test('expanded shell keeps the static control column', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.locator('.controls-panel').waitFor();
    const w = await page.locator('.controls-panel').evaluate((el) => el.getBoundingClientRect().width);
    expect(w).toBeGreaterThanOrEqual(300);
    expect(await page.locator('.bottomnav').count()).toBe(0);
  });
});

test.describe('B-6 landscape phone and chip row', () => {
  test('preset chips scroll inside the controls container instead of overflowing', async ({ page }) => {
    for (const [w, h] of [
      [390, 844],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/');
      // the chip row lives in the sheet body: open it (in landscape it is already open)
      if (!(await page.locator('.sheet-body').isVisible())) {
        await page.locator('.sheet-handle').click();
      }
      await page.locator('.chips').first().waitFor();
      const info = await page.evaluate(() => {
        const c = document.querySelector('.chips');
        if (!c) return null;
        return { scroll: c.scrollWidth, client: c.clientWidth, overlay: getComputedStyle(c).overflowX };
      });
      expect(info, `chips at ${w}x${h}`).not.toBeNull();
      expect(info!.overlay, `chips at ${w}x${h} must be horizontally scrollable`).toMatch(/auto|scroll/);
      expect(info!.scroll, `chips at ${w}x${h} should have something to scroll`).toBeGreaterThan(info!.client);
    }
  });
});
