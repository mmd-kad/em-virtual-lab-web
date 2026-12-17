/**
 * B2 acceptance — controls, forms, onboarding & help:
 *  - numeric fields keep invalid text, flag it inline (aria-invalid), and
 *    never silently revert; valid edits commit (incl. "1e7");
 *  - −/+ steppers: linear on θ, logarithmic (×1.25) on f, ε, μ, σ;
 *  - unit selectors: frequency Hz…THz and σ S/m ↔ mS/m keep the physics;
 *  - mode/polarization are segmented controls (U2b);
 *  - help sheet opens from any tab, closes with Escape;
 *  - first visit: start card + autoplay (unless reduced motion), shown once;
 *  - θ slider carries aria-valuetext with units; coarse pointers get 16px inputs;
 *  - Advanced group (pickers/window/quiver) is collapsed by default;
 *  - preset chips carry a one-line lesson; Brewster button explains on tap.
 */
import { expect, test, type Page } from '@playwright/test';

const gotoAnim = async (page: Page): Promise<void> => {
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(350);
};

const numField = (page: Page, label: string) =>
  page.locator('.field', { hasText: label }).locator('input.input').first();

test('invalid text is kept and flagged, not reverted', async ({ page }) => {
  await gotoAnim(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(300);
  const freq = page.locator('[data-testid=controls] input.input').first();
  await freq.click();
  await freq.fill('abc');
  await freq.blur();
  await expect(freq).toHaveValue('abc'); // kept, not silently reverted
  await expect(freq).toHaveAttribute('aria-invalid', 'true');
  const hintId = await freq.getAttribute('aria-describedby');
  expect(hintId).toBeTruthy();
  await expect(page.locator(`#${hintId}`)).toBeVisible();
  // correcting the value commits and clears the flag
  await freq.click();
  await freq.fill('2');
  await freq.blur();
  await expect(freq).not.toHaveAttribute('aria-invalid', 'true');
  await expect(freq).toHaveValue('2');
});

test('Reset drops rejected field text and its flag (QA m2)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(400);
  await page.locator('[data-testid=start-dismiss]').click().catch(() => {});
  const freq = page.locator('[data-testid=controls] input.input').first();
  await freq.click();
  await freq.fill('abc');
  await freq.blur();
  await expect(freq).toHaveAttribute('aria-invalid', 'true');
  await page.locator('[data-testid=controls] .btn', { hasText: 'Reset to defaults' }).click();
  await page.waitForTimeout(300);
  await expect(freq).not.toHaveAttribute('aria-invalid', 'true');
  await expect(freq).not.toHaveValue('abc');
});

test('the θ box and its slider read the same precision (QA m8)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(400);
  await page.locator('[data-testid=start-dismiss]').click().catch(() => {});
  await page.locator('.chip', { hasText: 'Glass → Air' }).first().click();
  await page.waitForTimeout(500);
  await page.locator('[data-testid=controls] .btn', { hasText: 'critical' }).click();
  await page.waitForTimeout(400);
  const box = await page.locator('.field', { hasText: 'Incidence angle' }).locator('input.input').first().inputValue();
  const label = (await page.locator('.field-theta-slider .slider-value').first().innerText()).trim();
  expect(label).toBe(`${box}°`);
});

test('steppers: logarithmic on frequency, linear on theta', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAnim(page);
  const fields = page.locator('[data-testid=controls] .numfield-row');
  const freqVal = async (): Promise<number> =>
    Number(await page.locator('[data-testid=controls] input.input').first().inputValue());
  const before = await freqVal();
  await fields.first().locator('.stepper').last().click();
  await page.waitForTimeout(200);
  const after = await freqVal();
  expect(after / before).toBeCloseTo(1.25, 2);

  const theta = numField(page, 'Incidence angle');
  const t0 = Number(await theta.inputValue());
  await theta.locator('..').locator('.stepper').last().click(); // numfield row +
  await page.waitForTimeout(200);
  expect(Number(await theta.inputValue())).toBeCloseTo(t0 + 1, 5);
});

test('frequency unit selector keeps the physical value', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAnim(page);
  const freq = page.locator('[data-testid=controls] input.input').first();
  await expect(freq).toHaveValue('1'); // 1 GHz default in GHz display
  const unit = page.locator('[data-testid=controls] select').filter({ hasText: 'GHz' }).first();
  await unit.selectOption('MHz');
  await page.waitForTimeout(200);
  await expect(freq).toHaveValue('1000'); // same 1e9 Hz, shown in MHz
});

test('mode and polarization are segmented controls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAnim(page);
  const seg = page.locator('[data-testid=controls] .segmented');
  expect(await seg.count()).toBeGreaterThanOrEqual(2);
  await page.locator('[data-testid=controls] .segmented button', { hasText: 'TM' }).first().click();
  await page.waitForTimeout(200);
  await expect(page.locator('[data-testid=controls] .segmented button', { hasText: 'TM' }).first()).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-testid=controls] .segmented button', { hasText: 'PEC' }).first().click();
  await page.waitForTimeout(200);
  await expect(page.locator('[data-testid=controls] .segmented button', { hasText: 'PEC' }).first()).toHaveAttribute('aria-pressed', 'true');
});

test('help sheet opens from any tab and closes with Escape', async ({ page }) => {
  await gotoAnim(page);
  await page.locator('.tab:visible, .navitem:visible').nth(1).click(); // Media
  await page.waitForTimeout(300);
  await page.locator('[data-testid=help-button]').click();
  await expect(page.locator('[data-testid=help-sheet]')).toBeVisible();
  await expect(page.locator('[data-testid=help-sheet]')).toContainText('What this is');
  await expect(page.locator('[data-testid=help-sheet]')).toContainText('Features & shortcuts');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-testid=help-sheet]')).toBeHidden();
});

test('first visit: start card + autoplay, shown once', async ({ page }) => {
  await gotoAnim(page);
  await expect(page.locator('[data-testid=start-card]')).toBeVisible();
  await expect(page.locator('.peek-play, .transport .tbtn.primary').first()).toHaveAttribute('aria-label', /pause/i);
  await page.locator('[data-testid=start-dismiss]').click();
  await expect(page.locator('[data-testid=start-card]')).toBeHidden();
  await page.reload();
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(300);
  await expect(page.locator('[data-testid=start-card]')).toHaveCount(0);
});

test('reduced motion: first visit does not autoplay', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoAnim(page);
  await expect(page.locator('[data-testid=start-card]')).toBeVisible();
  await expect(page.locator('.peek-play, .transport .tbtn.primary').first()).toHaveAttribute('aria-label', /play/i);
});

test('theta slider aria-valuetext carries units', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAnim(page);
  const slider = page.locator('[data-testid=controls] input[type=range][aria-label]');
  const vt = await slider.first().getAttribute('aria-valuetext');
  expect(vt ?? '').toMatch(/°|degree/i);
});

test.describe('coarse pointers', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('coarse pointers get 16px inputs', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoAnim(page);
    const fs = await page.locator('[data-testid=controls] input.input').first().evaluate((el) => getComputedStyle(el).fontSize);
    expect(parseFloat(fs)).toBeGreaterThanOrEqual(16);
  });
});

test('wave chips are visible; advanced popover is collapsed by default', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAnim(page);
  await expect(page.locator('.wave-chip[aria-pressed="true"]')).toHaveCount(3);
  const adv = page.locator('details.adv-pop');
  await expect(adv).toHaveCount(1);
  await expect(adv).not.toHaveAttribute('open', /.*/);
  await adv.locator('summary.adv-summary').click();
  await expect(adv).toHaveAttribute('open', '');
});

test('preset chips carry a lesson; sigma units switch', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAnim(page);
  await expect(page.locator('.chip-lesson').first()).toBeVisible();
  await expect(page.locator('.chip-lesson', { hasText: 'Brewster' }).first()).toBeVisible();

  await page.locator('.tab:visible, .navitem:visible').nth(1).click(); // Media
  await page.waitForTimeout(350);
  const sigmaSel = page.locator('.media-tab select').filter({ hasText: 'mS/m' }).first();
  await expect(sigmaSel).toHaveCount(1);
  await sigmaSel.selectOption('mS/m');
  await page.waitForTimeout(200);
  await expect(sigmaSel).toHaveValue('mS/m');
});

test('Brewster button is disabled until a Brewster angle exists', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAnim(page);
  const btn = page.locator('[data-testid=controls] button', { hasText: 'Go to Brewster' }).first();
  const crit = page.locator('[data-testid=controls] button', { hasText: 'Go to critical angle' }).first();
  // normal-incidence TE air→glass: no Brewster, no critical -> both disabled,
  // with the reason still readable underneath (pre-B2 behaviour, restored)
  await expect(btn).toBeDisabled();
  await expect(crit).toBeDisabled();
  await expect(page.locator('[data-testid=special-angle-reason]')).toContainText(/Brewster/i);
  // Brewster preset (p3, TM): the button enables and jumps to theta_B
  await page.locator('.chip').nth(3).click();
  await page.waitForTimeout(350);
  await expect(btn).toBeEnabled();
  await btn.click();
  await page.waitForTimeout(250);
  const theta = page.locator('.field', { hasText: 'Incidence angle' }).locator('input.input').first();
  expect(Math.abs(Number(await theta.inputValue()) - 56.31)).toBeLessThan(0.05);
});
