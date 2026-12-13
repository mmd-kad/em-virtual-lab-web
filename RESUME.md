# RESUME — EM Virtual Lab (Web port)

Status snapshot after the UI port (see git log for the exact state).

## Where things are
- MATLAB original (complete, public):  `I:\Hermes\Cloudflare-Projects\em-virtual-lab-matlab`
  → `https://github.com/mmd-kad/em-virtual-lab` (main)
- Web port (this repo, COMPLETE):      `I:\Hermes\Cloudflare-Projects\em-virtual-lab-web`
  → `https://github.com/mmd-kad/em-virtual-lab-web` (main, CI green)
  → Cloudflare Worker **`lab`** → **https://lab.electromagnetism.workers.dev** (LIVE, version c1b66695)

## What is done and verified
- Physics core: full port of core/*.m (solve, fields, standingWave, angleSweep,
  complex, constants, defaults, materials, presets). Golden fixtures exported from
  MATLAB R2024a are compared in tests/golden/matlab_golden.test.ts (300+ cases,
  8 significant digits).
- UI: all five tabs of the MATLAB app are implemented in Preact + signals:
  Field Animation (two animated phasor maps, component menus per polarization,
  incident/reflected/transmitted toggles, quiver for the in-plane TM field,
  window control), Media (eps/mu/sigma both half-spaces, quick materials, swap,
  derived n/eta/lambda/alpha/tan-delta/skin depth), Standing Wave (E and H
  envelopes + instantaneous curve + analytic node markers + extrema table +
  notes), Coefficients vs Angle (|Gamma|, phase, |tau|, phase or the R/T pair,
  Brewster/critical markers), Results and Theory (numeric report + KaTeX panel).
- Verification actually performed (not assumed):
  * `npm run typecheck`, `npm run lint`, `npm test` (5 files), `npm run build` — all green locally.
  * GitHub Actions CI (typecheck + lint + test + build) — green on commit 18aafc0.
  * `wrangler deploy --dry-run` — 82 asset files read from dist, bundle OK.
  * Browser run (vite preview, 1440x900): all five tabs render, no console errors;
    air->glass normal incidence gives Gamma=-0.2, tau=0.8, R=0.04, T=0.96, SWR=1.5;
    preset p3 (Brewster TM) gives |Gamma|=0 at 56.31 deg; PEC gives Gamma=-1, T=0,
    SWR=inf; preset p4 (glass->air 60 deg) gives |Gamma|=1, T=0, evanescent; the E
    map shows the incident/reflected fringes and the evanescent decay; play advances
    phi and the maps animate; invalid input shows the validation banner and the field
    re-syncs to the last valid value.

## Test fixes made during the port (all justified in the test comments)
- Matched-media (T7) and sweep (T10) grids now match MATLAB's 0:2:89.9 / 0:0.5:89.9.
- Golden comparison: numpy-style allclose (ATOL 1e-14, RTOL 1e-8) because small
  pieces of big parents (alpha, phases) and dust values (Aabs, Sz1) cannot be
  compared purely relatively across two languages.
- Fuzz suite: R+T=1 is asserted only for a lossless incident medium (for sigma1>0
  the incident/reflected cross term carries real power: measured R+T = 1.0493 while
  the total Sz is continuous to 4e-16). PEC no longer requires tangential-H
  continuity (it jumps by Js) and the normal condition is mu*Hz, not Hz.
- The state matrix really has 96 states, not the 106 the header claimed.

## Deployment (done)
- Worker `lab` on account `<account id in .secrets/cf_accounts.json>`, workers.dev
  subdomain `em-lab` → **https://lab.electromagnetism.workers.dev**
- Deployed with `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` from
  `.secrets/emlab.env` + `.secrets/cf_accounts.json`, then `npx wrangler deploy`
  (77 asset files, version c1b66695-4d43-4873-bdff-32d91195f12a).
- Verified live: HTTP 200 on `/`, `/assets/index-*.js` and `/manifest.webmanifest`
  are byte-identical (sha256) to the locally tested build; unknown paths return 404.
- The browser instance driven by the agent has no external network in this
  environment — verification was done with HTTP + hash comparison instead of a
  live screenshot.

## UI/UX plan progress (branch `ui-ux-polish`)
- **Phase 0 — visual bugs: done.** No stretched sidebar fields, full-width sliders,
  measured canvas margins (no clipped colour-bar/legend text), medium pills and a
  tagged z = 0 line, readable disabled buttons with a textual reason, one SummaryBar
  (1.00 GHz style, 4 significant digits), real subscripts in the DOM and on canvas,
  formula containers out of the Tab order, phase slider follows φ while playing with a
  ⟲ reset, minimum/maximum naming plus the partial-standing-wave note.
- **Phase 1 — layout: done.** Sidebar 320px with Source / Incidence / Presets cards;
  transport bar attached under the canvases (Play, φ slider, 0.25/0.5/1/2×, full screen,
  keyboard Space/←/→/R) and removed from the sidebar; canvases 4:3 side by side from
  720px up and stacked E → transport → H on a phone; controls after the simulation on
  phones (accordions, Incidence open) and a three-column bar on tablets; preset chips
  with an active highlight and "Custom" fallback; 14px base font, 44px touch targets,
  22px slider thumbs, inputs capped at 180px; live-values panel beside the maps ≥1280px.
- **Gates:** typecheck + lint + 5 vitest files + build green; `npx playwright test`
  (19 tests, Edge channel — no browser download) green, 20 screenshots in
  `test-results/shots/` at 390/834/1440/1920.

## Gotchas learned
- **`/user/tokens/verify` rejects this account-scoped token** ("Invalid API Token",
  code 1000) even though it deploys fine. Do not use it as a validity check; test
  with `GET /accounts` instead (200 = the token works).
- The GitHub repo has no Actions secrets, so `.github/workflows/deploy.yml` still
  fails in the deploy job while CI passes. Add `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID` as repo secrets to make pushes deploy automatically;
  until then deploy locally with wrangler.
- GitHub pushes from this network sometimes fail with "Empty reply from server";
  retrying works.

## Notes for the next session
- Local `wrangler` needed `npm i -D --no-save @cloudflare/workerd-windows-64@<workerd version>`
  on this machine (the platform binary was missing), otherwise wrangler exits with
  "The package @cloudflare/workerd-windows-64 could not be found".
- `dist/`, `.wrangler/` and `node_modules/` are git-ignored; the UI code is ~3.1k lines
  across src/state, src/render, src/lib, src/ui and src/i18n.
- No automated UI tests: the coverage config covers src/core only. UI verification is
  manual (see the checks above) — worth adding Playwright specs in tests/e2e later.
