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

test('standing extrema are exact and carry their scale (QA M2)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(450);
  await page.locator('[data-testid=start-dismiss]').click().catch(() => {});
  await page.locator('.tab:visible, .navitem:visible').nth(2).click(); // Standing
  await page.waitForTimeout(600);
  const head = await page.locator('.standing-tab table thead').first().innerText();
  expect(head).toContain('[V/m]');
  const rows = await page.locator('.standing-tab table tbody tr').allInnerTexts();
  expect(rows.length).toBeGreaterThan(3);
  // air -> glass, |Γ| = 0.2: every extremum is analytic — no grid sampling.
  for (const r of rows) {
    const cells = r.split(/\t| {2,}/).map((c) => c.trim()).filter(Boolean);
    const value = Number(cells[cells.length - 1]);
    expect(Number.isFinite(value)).toBe(true);
    expect([0.8, 1.2]).toContain(value);
  }
  // H rows state the η₁|H| scale instead of claiming plain SI
  expect(rows.some((r) => /η1\|H\||η.*H.*minimum/i.test(r))).toBe(true);
  await expect(page.locator('.standing-tab .card .hint').first()).toBeVisible();
});

test('lossy media report a labelled constant-phase angle, never NaN/undefined (QA M1)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(450);
  await page.locator('[data-testid=start-dismiss]').click().catch(() => {});
  await page.locator('.chip', { hasText: 'FR-4' }).first().click(); // lossy preset
  await page.waitForTimeout(700);
  const strip = await page.locator('[data-testid=result-strip]').innerText();
  expect(strip).toContain('const. phase');
  expect(strip).not.toMatch(/undefined|NaN/);
  await page.locator('.tab:visible, .navitem:visible').nth(4).click(); // Results
  await page.waitForTimeout(900);
  const text = await page.locator('.results-tab').innerText();
  expect(text).toContain('const. phase');
  expect(text).not.toMatch(/undefined|NaN/);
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

test('B-17 standing instantaneous is the physical field (PEC pinned nodes)', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('emlab.theme', 'dark'));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(450);
  await page.locator('[data-testid=start-dismiss]').click().catch(() => {});
  // PEC at normal incidence: pure standing wave; tangential E must vanish at phi=0
  await page.locator('[data-testid=controls] .segmented button', { hasText: 'Perfect conductor' }).click();
  await page.waitForTimeout(400);
  const playBtn = page.locator('[data-testid=play-toggle]').first();
  if (/pause/i.test((await playBtn.getAttribute('aria-label')) ?? '')) await playBtn.click();
  await page.waitForTimeout(300);

  const setPhase = async (deg: number): Promise<void> => {
    await page.locator('.tab:visible, .navitem:visible').nth(0).click();
    await page.waitForTimeout(300);
    await page.locator('.tphase input[type="range"]').first().evaluate((el, d) => {
      const inp = el as HTMLInputElement;
      inp.value = String(d);
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }, deg);
    await page.waitForTimeout(250);
    await page.locator('.tab:visible, .navitem:visible').nth(2).click();
    await page.waitForTimeout(500);
  };

  const sample = () =>
    page.evaluate(() => {
      const cv = document.querySelector('.standing-tab canvas.plot') as HTMLCanvasElement;
      const ctx = cv.getContext('2d')!;
      const { data, width: W, height: H } = ctx.getImageData(0, 0, cv.width, cv.height);
      // instantaneous curve paint: T.accent #4693FF (dark). The envelope E is
      // #82B6FF — its antialiased edge blends leak into a loose mask, so the
      // core test is tight (R<95, G 120..170, B>220) and sampling is limited
      // to the plot area (below the legend strip, above the x tick labels).
      const isAccent = (i: number): boolean => {
        const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
        return b > 220 && r < 95 && g > 120 && g < 170 && b > r + 90;
      };
      // node vline paint: T.node #67E8A5 (dark)
      const isNode = (i: number): boolean => {
        const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
        return g > 175 && r < 165 && b < 225 && g > r + 35;
      };
      let minY = H;
      let maxY = 0;
      let count = 0;
      const nodeCols: Array<{ x: number; n: number }> = [];
      const colMean: number[] = new Array(W).fill(-1);
      const colLo: number[] = new Array(W).fill(-1);
      const colHi: number[] = new Array(W).fill(-1);
      for (let x = 54; x < W - 12; x++) {
        let sum = 0;
        let n = 0;
        let nodeN = 0;
        let lo = -1;
        let hi = -1;
        for (let y = 48; y < H - 40; y++) {
          const i = (y * W + x) * 4;
          if (isAccent(i)) {
            sum += y;
            n++;
            count++;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            if (lo < 0 || y < lo) lo = y;
            if (hi < 0 || y > hi) hi = y;
          }
          if (isNode(i)) nodeN++;
        }
        colMean[x] = n ? sum / n : -1;
        colLo[x] = lo;
        colHi[x] = hi;
        if (nodeN > (H - 88) * 0.15) nodeCols.push({ x, n: nodeN });
      }
      // cluster adjacent vline columns; center = column with the most
      // node-coloured pixels (the rasterized line centre, sub-pixel accurate)
      const centers: number[] = [];
      let cluster: Array<{ x: number; n: number }> = [];
      const flush = (): void => {
        if (!cluster.length) return;
        let best = cluster[0]!;
        for (const c of cluster) if (c.n > best.n) best = c;
        centers.push(best.x);
        cluster = [];
      };
      for (const c of nodeCols) {
        if (cluster.length && c.x - cluster[cluster.length - 1]!.x > 3) flush();
        cluster.push(c);
      }
      flush();
      return { spread: count ? maxY - minY : 0, count, centers, colMean, colLo, colHi };
    });

  type Sample = Awaited<ReturnType<typeof sample>>;
  const yAt = (s: Sample, x: number): number => {
    for (let d = 0; d <= 3; d++) {
      for (const xx of [x - d, x + d]) {
        const v = s.colMean[xx];
        if (v !== undefined && v >= 0) return v;
      }
    }
    return -1;
  };

  // 1) flat zero at phi=0 vs full swing at phi=90
  await setPhase(0);
  const s0 = await sample();
  await setPhase(90);
  const s90 = await sample();
  expect(s0.count, 'accent pixels at phi=0').toBeGreaterThan(50);
  expect(s90.spread, 'swing at phi=90').toBeGreaterThan(80);
  expect(s0.spread, `flat-zero spread ${s0.spread} vs swing ${s90.spread}`).toBeLessThanOrEqual(s90.spread / 5);

  // 2) nodes pinned, antinodes swing, between phi=45 and phi=225 (for a PEC
  // the E phasor is purely imaginary, so the curve follows sin(phi): 45 and
  // 135 would be identical — 225 negates it instead)
  await setPhase(45);
  const s45 = await sample();
  await setPhase(225);
  const s225 = await sample();
  const nodes = s45.centers.filter((x) => x > 60 && x < s45.colMean.length - 60);
  expect(nodes.length, `node vlines detected: ${s45.centers.length}`).toBeGreaterThanOrEqual(2);
  // zero line from the phi=0 flat-curve sample (median accent y)
  const zeroYs = s0.colMean.filter((v) => v >= 0).sort((a, b) => a - b);
  const zeroY = zeroYs[Math.floor(zeroYs.length / 2)] ?? -1;
  expect(zeroY, 'zero line from phi=0 sample').toBeGreaterThan(0);
  // pinned: within +-3 columns of a node vline, the curve passes within 4px
  // of the zero line at BOTH phases (dash gaps make the exact column sparse,
  // and the crossing is steep, so distance-to-zero is the stable metric)
  const distToZero = (s: Sample, x: number): number => {
    let best = Infinity;
    for (let dx = -3; dx <= 3; dx++) {
      const lo = s.colLo[x + dx] ?? -1;
      const hi = s.colHi[x + dx] ?? -1;
      if (lo < 0) continue;
      const d = zeroY < lo ? lo - zeroY : zeroY > hi ? zeroY - hi : 0;
      if (d < best) best = d;
    }
    return best;
  };
  // Dash gaps + the steep zero crossing put the nearest ink ~7-9px from the
  // zero line even when it is pinned exactly; the pinned signature is a
  // small distance that is EQUAL at both phases (a moving zero drifts).
  let pinned = 0;
  for (const x of nodes) {
    const d45 = distToZero(s45, x);
    const d225 = distToZero(s225, x);
    if (d45 <= 10 && d225 <= 10 && Math.abs(d45 - d225) <= 3) pinned++;
  }
  expect(pinned, 'nodes pinned at the zero line for phi=45 and phi=225').toBeGreaterThanOrEqual(2);
  let swung = 0;
  for (let i = 0; i + 1 < nodes.length; i++) {
    const mid = Math.round((nodes[i]! + nodes[i + 1]!) / 2);
    const a = yAt(s45, mid);
    const b = yAt(s225, mid);
    if (a >= 0 && b >= 0 && Math.abs(a - b) > 12) swung++;
  }
  expect(swung, 'antinodes swing between phi=45 and phi=225').toBeGreaterThanOrEqual(2);
});
