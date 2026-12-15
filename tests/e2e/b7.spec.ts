/**
 * B7 acceptance — tests, docs, CI & delivery:
 *  - desktop reaches >=50 fps while playing (60 fps cap, governor idle);
 *  - README/docs exist with the live link and real screenshots on disk;
 *  - RESUME.md is sanitised (no machine paths, no credential locations,
 *    no stale hashes, exactly one live URL);
 *  - CI runs the Playwright suite and uploads screenshot artifacts.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const root = process.cwd();
const read = (rel: string): string => readFileSync(join(root, rel), 'utf-8');

test('desktop animation sustains >=50 fps while playing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.locator('[data-testid=start-dismiss]').click({ timeout: 2000 }).catch(() => {});
  const label = await page.locator('.transport .tbtn.primary').first().getAttribute('aria-label');
  if (label && /play/i.test(label)) await page.keyboard.press('Space');
  const frames = await page.evaluate(
    () =>
      new Promise<number>((res) => {
        let n = 0;
        const t0 = performance.now();
        const step = (): void => {
          n++;
          if (performance.now() - t0 < 2000) requestAnimationFrame(step);
          else res(n);
        };
        requestAnimationFrame(step);
      }),
  );
  expect(frames).toBeGreaterThanOrEqual(100); // in 2 s
});

test('docs exist with live link, screenshots and validation numbers', () => {
  const readme = read('README.md');
  expect(readme).toContain('https://lab.electromagnetism.workers.dev');
  expect(readme).toContain('docs/img/mobile.png');
  expect(existsSync(join(root, 'docs/img/mobile.png'))).toBe(true);
  expect(existsSync(join(root, 'docs/img/hero-desktop.png'))).toBe(true);
  for (const f of ['docs/ARCHITECTURE.md', 'docs/VALIDATION.md', 'docs/THEORY_MAP.md']) {
    expect(read(f).length, f).toBeGreaterThan(500);
  }
  expect(read('docs/VALIDATION.md')).toContain('1e-8');
  expect(read('docs/ARCHITECTURE.md')).toContain('src/core');
});

test('RESUME is sanitised and current', () => {
  const resume = read('RESUME.md');
  expect(resume).not.toMatch(/[A-Za-z]:\\/);
  expect(resume).not.toContain('.secrets');
  expect(resume).not.toContain('181742d');
  expect(resume).not.toContain('c1b66695');
  expect(resume.split('https://lab.electromagnetism.workers.dev').length - 1).toBe(1);
  expect(resume).toContain('B7');
});

test('CI runs e2e and uploads screenshot artifacts', () => {
  const ci = read('.github/workflows/ci.yml');
  expect(ci).toContain('playwright test');
  expect(ci).toContain('upload-artifact');
  expect(ci).toContain('test-results/');
});
