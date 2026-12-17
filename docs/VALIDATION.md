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

## QA pass 2026-12-17 (post-B7)

An external QA pass over the deployed build (desktop 1920x959, both themes) found no
physics errors and no blockers; every fix below is UI/display only (`src/core/**`,
the golden fixtures and the fuzz suites are untouched). Report: `docs/QA-2026-12-17.md`.

An external QA pass over the deployed build (desktop 1920×959, both themes)
found no physics errors and no blockers; every fix below is UI/display only,
`src/core/**`, the golden fixtures and the fuzz suites are untouched.

- **M1 (lossy refraction angle).** `theta_t_deg` is NaN by design when sin θt is
  complex, and the panels printed `undefined°` / `NaN°`. They now report the
  direction of the **constant-phase planes**, atan2(Re kx, Re kz2), labelled
  `θt (const. phase)` in the strip, the Live values panel and the Results table,
  with the same number in the copied text report. The field map's k_t ray is
  drawn along that direction too (it used to disappear in lossy media).
- **M2 (extrema table).** H rows sat on the η₁|H| scale under a `|field| [SI]`
  header. The header is now `|field| [V/m]`, every H row is labelled
  `η₁|H| …`, a footnote states the scale, H-maximum rows exist, and all four
  kinds are listed. The values are **analytic** (1 − |Γ|, 1 + |Γ| scaled by
  |cE| / η₁|cH|), so a maximum is exactly 1.20000 rather than the sampled
  1.19985 and a near-critical node is exactly 1 − |Γ|.
- **m1 (start card).** It used to float over the Live values panel and the
  transport bar (and over the app bar on a phone), swallowing clicks meant for
  the panels. It now lives inside `.anim-stage` and anchors to the top-right of
  the map area — the surface it is about — never over the read-outs, the
  transport, a tab body or the app bar (guarded by a spec at 1024/1280/1440).
- **m2 (Reset).** A rejected field text ("abc") survived "Reset to defaults".
  Whole-state commands (Reset, a preset, a material, Swap) bump `editsReset`,
  and a flagged field drops its text and flag then; a plain rejected edit still
  survives (C-04, still spec'd).
- **m3 (raw notation).** `*σ*` in the Live values heading went through Rich; the
  component menu showed `E_z` (Unicode has no subscript z) and is now plain
  `Ez`/`Hz`/`|E|`; a PEC no longer prints `n₂ = Inf` / `α₂ = NaN` in the Results
  table or `α₂ = NaN` in the formula panel. The markup spec now also fails on
  raw-notation fallbacks (`_[A-Za-z]`, `^[0-9]`), which caught a literal `k_z1`
  in the Standing Wave notes.
- **m4/m5/m7/m8 (minor).** The formula panel's TE/TM lines use exact solves at
  the current angle (`bothPol`) instead of the nearest 0.5° sweep point, so they
  agree with the headline at Brewster; a θ change drops a stale sweep cursor
  read-out; the in-plane quiver is drawn over a |E| map as well (it needed a
  signed component map before) and only on the E map, where the in-plane field
  lives; the θ box and its slider now print the same six significant digits
  (41.8103), so a computed shortcut no longer disagrees with the slider label.
- Regression specs added: `b3` (extrema exactness + scale, lossy const-phase),
  `b2` (Reset clears rejected text, θ precision), `review` (start card never
  covers the read-outs or the transport), `markup` (raw-notation fallbacks).
- Still open from that report: QA on a real 390px phone (touch targets, above
  the fold) — the automated 390px gates pass; the service-worker
  "new version available — reload" prompt the report suggested already ships
  (`S.pwa.updateAvailable` via `virtual:pwa-register`).
