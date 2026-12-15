# Validation — how correctness is established

Generated from the test suites in this repo (no hand-waved numbers).
Re-run with `npm test` (Vitest) and `npm run test:e2e` (Playwright).

## Physics: golden comparison against MATLAB

`tests/golden/matlab_golden.test.ts` compares the TypeScript core against
fixtures exported from the MATLAB reference implementation
(`tools/export_golden.m`, run under MATLAB R2024a):

- relative tolerance **1e-8** with an absolute floor **ATOL = 1e-14**
  (numpy `allclose` semantics — small pieces of large parents and dust
  values cannot be compared purely relatively across two languages);
- numeric Brewster angles compared to **2e-6 absolute**.

## Physics: fuzz / property suite

`tests/unit/fuzz.test.ts` ports the 46-state matrix of the MATLAB fuzz probe
and extends it with presets, quick materials, view-window and display-toggle
combinations (**96 states**), plus **5,000 seeded random cases** over the
full parameter limits. Assertions per case:

- no NaN/Inf in solve outputs or field caches;
- **R + T = 1 within 1e-9** whenever the incident medium is lossless
  (with sigma1 > 0 the incident/reflected cross term carries real power in
  the lossy medium, so the identity is only gated for lossless medium 1);
- interface Poynting (Sz) continuity to **1e-12** otherwise;
- boundary conditions within **1e-12** relative to the field scale.

## Unit tests

- Vitest: **5 files, 37 tests, all passing** (`npm test`).

## End-to-end UI tests

- Playwright: **101 tests** across `tests/e2e/` (b1/b1a/b1b layout specs,
  b2 forms, b3 maps/charts, b4 contrast/focus, b5 accessibility patterns,
  b6 PWA budgets, markup gate, phase-1 regression, axe gates, screenshot
  matrix). CI runs the full suite on every push and uploads the
  `test-results/` screenshots as a workflow artifact.
- Notable executed checks: frame governor steps the grid down under 20x CPU
  throttle and rendering freezes while the page is hidden; axe reports zero
  serious/critical violations at 390 / 844x390 / 1366 / 1440 in both themes.

## Budgets (measured)

- Initial JS (entry chunk only, KaTeX and non-default tabs lazy):
  **≤ 40 KB gzip** (build-verified, see `tests/e2e/b6.spec.ts`).
- Animation: 60 fps cap on desktop with a frame governor that lowers the
  field grid (241 → 121) when draw time overruns; rendering pauses when the
  page is hidden or the stage is off-screen.

## What is deliberately NOT covered

- No pixel-diffing of screenshots (they are inspected by eye; the specs
  assert geometry/behaviour, not bitmaps).
- KaTeX fonts are excluded from the service-worker precache, so formulas
  on the Results tab fall back to a serif stack when fully offline.
