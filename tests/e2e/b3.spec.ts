/**
 * B3 acceptance — maps, charts & per-tab depth:
 *  - layered maps (chrome over pixels) with geometry overlay (M-04);
 *  - frame governor steps the grid down under CPU throttle (M-01, B-13),
 *    rendering pauses while the page is hidden;
 *  - probe by click/drag, wheel zoom, double-click reset (C-08);
 *  - sweep: draggable θ cursor, TE/TM compare + legend toggles, θB markers
 *    for both polarizations, compact segmented chart switch, PNG export;
 *  - standing: instantaneous curve follows φ while playing, extrema
 *    collapsible in compact, PNG export;
 *  - results: grouped tables, CSV export, live theory values;
 *  - every canvas is role=img with a generated aria-label (M-06).
 */
import { expect, test, type Page } from '@playwright/test';

const canvasHash = async (page: Page, sel: string): Promise<string> =>
  page.locator(sel).first().evaluate((el) => (el as HTMLCanvasElement).toDataURL().slice(0, 6000));

test('layered maps with geometry chrome and aria labels', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(500);
  await expect(page.locator('.fieldmap-chrome')).toHaveCount(2);
  const anim = page.locator('.fieldmap-anim').first();
  await expect(anim).toHaveAttribute('role', 'img');
  const label = await anim.getAttribute('aria-label');
  expect(label ?? '').toMatch(/map/i);
  expect(label ?? '').toMatch(/TE|TM/);
  // the chrome layer actually drew marks (geometry overlay, pills, colour bar)
  const ink = await page.locator('.fieldmap-chrome').first().evaluate((el) => {
    const cv = el as HTMLCanvasElement;
    const ctx = cv.getContext('2d');
    if (!ctx) return 0;
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) n++;
    return n;
  });
  expect(ink).toBeGreaterThan(1000);
});

test('rendering pauses while hidden; governor steps grid down under throttle', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(500);
  const stage = page.locator('.anim-stage').first();
  expect(await stage.getAttribute('data-grid')).toBe('241x241');

  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
  });
  await page.waitForTimeout(300);
  const h1 = await canvasHash(page, '.fieldmap-anim');
  await page.waitForTimeout(800);
  const h2 = await canvasHash(page, '.fieldmap-anim');
  expect(h2).toBe(h1); // frozen while hidden
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
  });
  await page.waitForTimeout(900);
  const h3 = await canvasHash(page, '.fieldmap-anim');
  expect(h3).not.toBe(h1); // playing again (autoplay on first visit)

  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 });
  let grid = await stage.getAttribute('data-grid');
  for (let i = 0; i < 16 && grid === '241x241'; i++) {
    await page.waitForTimeout(500);
    grid = await stage.getAttribute('data-grid');
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  expect(grid).not.toBe('241x241');
});

test('probe by click, wheel zoom, double-click reset', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(500);
  await page.locator('[data-testid=start-dismiss]').click().catch(() => {});
  const box = await page.locator('.fieldmap-anim').first().boundingBox();
  const cx = box!.x + box!.width * 0.55;
  const cy = box!.y + box!.height * 0.45;
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(300);
  const card = page.locator('[data-testid=probe-card]');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Medium');
  const zBefore = await card.locator('dd').nth(1).innerText();
  // wheel zoom in over the map
  await page.mouse.move(cx, cy);
  await page.mouse.wheel(0, -600);
  await page.waitForTimeout(600);
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(300);
  const zAfterZoom = await page.locator('[data-testid=probe-card] dd').nth(1).innerText();
  expect(zAfterZoom).not.toBe(zBefore);
  // double-click resets the window
  await page.mouse.dblclick(cx, cy);
  await page.waitForTimeout(600);
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(300);
  const zAfterReset = await page.locator('[data-testid=probe-card] dd').nth(1).innerText();
  expect(zAfterReset).toBe(zBefore);
});

test('sweep: drag theta, compare toggle, PNG, compact switch', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(450);
  await page.locator('[data-testid=start-dismiss]').click().catch(() => {});
  await page.locator('.tab:visible, .navitem:visible').nth(3).click(); // Sweep
  await page.waitForTimeout(500);
  const thetaInput = page.locator('.field', { hasText: 'Incidence angle' }).locator('input.input').first();
  const before = Number(await thetaInput.inputValue());
  const box = await page.locator('.sweep-tab canvas.plot').first().boundingBox();
  await page.mouse.move(box!.x + box!.width * 0.25, box!.y + box!.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.65, box!.y + box!.height * 0.5, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  const after = Number(await thetaInput.inputValue());
  expect(after).toBeGreaterThan(before + 5);

  const hashBoth = await canvasHash(page, '.sweep-tab canvas.plot');
  await page.locator('.sweep-tab .toggle', { hasText: 'Compare' }).click();
  await page.waitForTimeout(400);
  const hashOne = await canvasHash(page, '.sweep-tab canvas.plot');
  expect(hashOne).not.toBe(hashBoth);

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.locator('[data-testid=sweep-png-0]').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.png$/);

  // compact: one chart at a time behind the segmented switch
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  await expect(page.locator('.sweep-switch')).toBeVisible();
  await page.locator('.sweep-switch button').nth(2).click();
  await page.waitForTimeout(400);
  const visibleCount = await page.locator('.sweep-chart').evaluateAll((els) =>
    els.filter((el) => getComputedStyle(el).display !== 'none').length,
  );
  expect(visibleCount).toBe(1);
});

test('standing: instantaneous follows phase, extrema collapses compact, PNG', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(450);
  await page.locator('[data-testid=start-dismiss]').click().catch(() => {});
  await page.locator('.tab:visible, .navitem:visible').nth(2).click(); // Standing
  await page.waitForTimeout(500);
  const h1 = await canvasHash(page, '.standing-tab canvas.plot');
  await page.keyboard.press('Space'); // play (autoplay may already be on: ensure playing)
  await page.waitForTimeout(300);
  const playingLabel = await page.locator('.peek-play, .transport .tbtn.primary').first().getAttribute('aria-label');
  if (playingLabel && /play/i.test(playingLabel)) await page.keyboard.press('Space');
  await page.waitForTimeout(1200);
  const h2 = await canvasHash(page, '.standing-tab canvas.plot');
  expect(h2).not.toBe(h1);

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.locator('[data-testid=download-standing-e]').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/png$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const det = page.locator('[data-testid=extrema-details]');
  await expect(det).not.toHaveAttribute('open', '');
  await det.locator('summary').click();
  await expect(det).toHaveAttribute('open', '');
});

test('results: grouped tables, CSV export, live theory values', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(450);
  await page.locator('.tab:visible, .navitem:visible').nth(4).click(); // Results
  await page.waitForTimeout(500);
  await expect(page.locator('.results-tab')).toContainText('Media');
  await expect(page.locator('.results-tab')).toContainText('Coefficients');
  await expect(page.locator('.results-tab')).toContainText('Special angles');
  await expect(page.locator('[data-testid=theory-live]')).toContainText('Γ');
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.locator('.report-actions .btn', { hasText: 'CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/csv$/);
});

test('every canvas has role=img and an aria-label', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(400);
  const check = async (sel: string): Promise<number> =>
    page.locator(sel).evaluateAll((els) =>
      els.filter((el) => el.getAttribute('role') === 'img' && (el.getAttribute('aria-label') ?? '').length > 3).length,
    );
  expect(await check('.fieldmap-anim')).toBe(2);
  for (const i of [2, 3]) {
    await page.locator('.tab:visible, .navitem:visible').nth(i).click();
    await page.locator('.content canvas.plot').first().waitFor({ timeout: 15000 });
    expect(await check('canvas.plot'), `tab ${i}`).toBeGreaterThanOrEqual(1);
  }
});
