# RESUME — EM Virtual Lab (Web port)

Status snapshot after the B1–B7 UI/UX programme (see git log for the exact
state). This file is the handover note for the next session: keep it free of
machine-local paths and credential locations.

## Where things are

- MATLAB original (complete, public):
  <https://github.com/mmd-kad/em-virtual-lab>
- Web port (this repo): <https://github.com/mmd-kad/em-virtual-lab-web>
- Live site: https://lab.electromagnetism.workers.dev — the deployment of
  the latest `main` (B1a–B7 UI/UX programme, reviewer pass, and the frontend
  rework R1–R8). CI (typecheck, lint, unit, golden/fuzz parity, Playwright
  e2e) and Deploy jobs are green on every push (secrets configured).

## What is done and verified

- **Physics core:** full port of the MATLAB core (solve, fields,
  standingWave, angleSweep, complex, constants, defaults, materials,
  presets). Golden fixtures exported from MATLAB R2024a are compared in
  `tests/golden/matlab_golden.test.ts` (RTOL 1e-8, ATOL 1e-14, Brewster
  angles to 2e-6 absolute). The fuzz suite (`tests/unit/fuzz.test.ts`)
  covers 96 structured states plus 5,000 seeded random cases.
- **UI:** all five tabs of the MATLAB app in Preact + signals — Field
  Animation (layered animated maps with geometry overlay, probe, wheel/pinch
  zoom, quiver, frame governor), Media (ε/μ/σ with log steppers, SI unit
  selectors, quick materials, swap, derived values), Standing Wave
  (envelopes + instantaneous curve + labelled extrema), Coefficients vs
  Angle (both polarizations, Brewster/critical markers with values,
  draggable θ cursor, compare/legend toggles, PNG export), Results and
  Theory (grouped tables, copy/CSV, lazy KaTeX).
- **Shell:** one DOM, container queries decide placement — compact phone
  (bottom sheet + bottom nav), medium drawer, landscape rail, expanded
  static column with viewport-filling maps. JS adds behaviour only.
- **Batches:** Phase 0/1/2 (visual bugs, layout, typography/theme) · B1
  adaptive shell (B1a compact CSS-first, B1b drawer/rail/expanded fill) ·
  B2 forms (steppers, inline validation, segmented controls, help sheet,
  first-visit onboarding + autoplay) · B3 maps/charts (chrome+pixel layers,
  governor, geometry, probe, compare, grouped results) · B4 theming
  (contrast tokens ≥4.5:1, global focus ring, identity exploration in
  `docs/identity-exploration/`, chosen direction shipped) · B5 accessibility
  (ARIA tabs, skip link, live region, reduced motion) · B6 PWA/performance
  (lazy KaTeX and tabs, ≤40 KB gzip initial JS, SW update toast, install
  prompt, storage policy) · B7 delivery (60 fps cap, CI e2e + screenshot
  artifacts, README/docs, this file). A pre-B1 raw-markup sweep also
  landed: every text consumer typesets Rich markup or flattens it via
  `plainText`, guarded by `tests/e2e/markup.spec.ts`.
- **Verification actually performed:** `npm run typecheck`, `npm run lint`,
  `npm test` (5 files, 37 tests), `npm run build`, and the Playwright suite
  (`npm run test:e2e`, 100+ tests incl. axe gates and the b1–b7 specs) —
  green locally and in CI. Spot physics checks: air→glass normal incidence
  Γ = −0.2, τ = 0.8, R = 0.04, T = 0.96, SWR = 1.5; Brewster TM |Γ| = 0 at
  56.31°; PEC Γ = −1; glass→air 60° TIR with evanescent decay. After each
  deploy, `/`, the JS and CSS assets are byte-identical (sha256) to the
  local build of the same commit.

## Post-B7 QA pass (QA report of 2026-12-17)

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

## Deployment history

- Deploy 1 (2026-12-13): the initial port.
- Deploy 2 (2026-12-13): Phase 0–1 UI/UX work (branch `ui-ux-polish`).
- Since then: every push to `main` deploys automatically via GitHub Actions
  (typecheck, lint, unit tests, Playwright e2e, build, then Cloudflare
  Workers deploy). Renaming the workers.dev subdomain is not a deployment.

## Test fixes made during the port (all justified in the test comments)

- Sweep grids match MATLAB's 0:2:89.9 / 0:0.5:89.9.
- Golden comparison uses numpy-style allclose (ATOL 1e-14, RTOL 1e-8)
  because small pieces of big parents and dust values cannot be compared
  purely relatively across two languages.
- Fuzz suite: R+T = 1 is asserted only for a lossless incident medium (for
  σ₁ > 0 the incident/reflected cross term carries real power while Sz
  stays continuous). PEC no longer requires tangential-H continuity (it
  jumps by Js) and the normal condition is μ·Hz, not Hz.
- The state matrix really has 96 states.

## Gotchas learned

- The Cloudflare token-verify endpoint (`/user/tokens/verify`) rejects this
  account-scoped token even though deploys succeed. Do not use it as a
  validity check.
- GitHub pushes from this network sometimes fail with "Empty reply from
  server"; retrying works.
- On some Windows setups, local `wrangler` needs the platform binary
  package installed separately or it exits with a "could not be found"
  error for the workerd binary. CI deploys are unaffected.

## Notes for the next session

- `dist/`, `.wrangler/` and `node_modules/` are git-ignored.
- Storage policy: `localStorage` holds only `emlab.theme`,
  `emlab.lastTab`, `emlab.hasVisited`. No URL state, no parameter
  persistence.
- CI uploads `test-results/` (screenshots) as a workflow artifact on every
  run — inspect them before merging UI changes.
- Docs: `README.md`, `docs/ARCHITECTURE.md`, `docs/VALIDATION.md`,
  `docs/THEORY_MAP.md`; identity exploration screenshots live in
  `docs/identity-exploration/`.
