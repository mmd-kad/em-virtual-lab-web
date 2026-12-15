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
