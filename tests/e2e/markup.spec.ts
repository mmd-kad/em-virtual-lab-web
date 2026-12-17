/**
 * Raw-markup regression gate (pre-B1a bug): dictionary strings carry Rich
 * markup (*E*_{y}, Frequency *f*, *n*_{1}...). Every text consumer must
 * typeset it (Rich) or flatten it (plainText for <option>/aria-label/title).
 * This spec fails if ANY visible text, option label, aria-label or title on
 * ANY tab contains a raw "*" or "_{" from the markup language.
 */
import { expect, test, type Page } from '@playwright/test';

const scan = async (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const bad: string[] = [];
    const check = (where: string, text: string): void => {
      if (text.includes('*') || text.includes('_{')) bad.push(`${where}: ${text.slice(0, 140)}`);
      // QA m3: plainText cannot map some symbols (no Unicode subscript z), so a
      // fallback like "E_z" or "10^3" is a raw-notation leak too.
      else if (/_[A-Za-z]|\^[0-9]/.test(text)) bad.push(`${where} (raw notation): ${text.slice(0, 140)}`);
    };
    // visible text nodes (skips display:none subtrees and KaTeX's hidden MathML)
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const el = node.parentElement;
      if (!el || el.closest('.katex-mathml')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      check('text', node.textContent ?? '');
    }
    // every <option> label (closed selects only show one, but all must be plain)
    document.querySelectorAll('option').forEach((o) => check('option', o.textContent ?? ''));
    // accessible names + tooltips anywhere in the DOM
    document.querySelectorAll('[aria-label]').forEach((el) => check('aria-label', el.getAttribute('aria-label') ?? ''));
    document.querySelectorAll('[title]').forEach((el) => check('title', el.getAttribute('title') ?? ''));
    return bad;
  });

const dismissStart = async (page: Page): Promise<void> => {
  await page.locator('[data-testid=start-dismiss]').click({ timeout: 2000 }).catch(() => {});
};

test('no raw markup on any tab (desktop)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(450);
  await dismissStart(page);

  const waits: Record<string, string> = {
    animation: '.anim-controls',
    media: '.media-tab',
    standing: '.standing-tab canvas.plot',
    sweep: '.sweep-tab canvas.plot',
    results: '.results-tab table',
  };
  const tabs = ['animation', 'media', 'standing', 'sweep', 'results'] as const;
  for (let i = 0; i < tabs.length; i++) {
    if (i > 0) {
      await page.locator('.tab:visible, .navitem:visible').nth(i).click();
    }
    await page.locator(waits[tabs[i]]!).first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(350);
    if (tabs[i] === 'animation') {
      // expose the component pickers / window / quiver labels
      await page.locator('.adv-pop summary').first().click().catch(() => {});
      await page.waitForTimeout(200);
    }
    if (tabs[i] === 'results') {
      await page.locator('.results-tab .katex').first().waitFor({ timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(300);
    }
    const bad = await scan(page);
    expect(bad, `tab ${tabs[i]}`).toEqual([]);
  }
});

test('no raw markup on phone tabs (sheet open)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.map-e').waitFor();
  await page.waitForTimeout(450);
  await dismissStart(page);
  // open the sheet halfway so every control label is visible
  await page.locator('[data-testid=sheet-handle]').click();
  await page.waitForTimeout(350);
  expect(await scan(page), 'animation (sheet half)').toEqual([]);

  await page.locator('[data-testid=nav-media]').click();
  await page.locator('.media-tab').waitFor({ timeout: 15000 });
  await page.waitForTimeout(350);
  expect(await scan(page), 'media (phone)').toEqual([]);
});
