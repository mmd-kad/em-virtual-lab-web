# RESUME — EM Virtual Lab (Web port)

Status snapshot after the UI port (see git log for the exact state).

## Where things are
- MATLAB original (complete, public):  `I:\Hermes\Cloudflare-Projects\em-virtual-lab-matlab`
  → `https://github.com/mmd-kad/em-virtual-lab` (main)
- Web port (this repo, COMPLETE):      `I:\Hermes\Cloudflare-Projects\em-virtual-lab-web`
  → `https://github.com/mmd-kad/em-virtual-lab-web` (main, CI green)
  → Cloudflare Worker `em-virtual-lab` (static assets from ./dist) — **NOT UPLOADED YET**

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

## Remaining work — the only blocker
Deploy to Cloudflare. The stored token in `.secrets/emlab.env` (CF_TOKEN_EMLAB) is
rejected by the API (code 9109, invalid token), and the GitHub repo has no
CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID secrets, so the deploy job fails at
wrangler-action while the CI job passes.

To finish, one of:
1. Write a fresh Cloudflare API token (Account -> Workers Scripts -> Edit) to
   `.secrets/emlab.env` as `export CF_TOKEN_EMLAB=...` and run
   `npx wrangler deploy` with CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID set; or
2. Add the same two values as GitHub repo secrets so the existing
   `.github/workflows/deploy.yml` publishes on every push; or
3. `npx wrangler login` (OAuth in the browser) for a one-off local deploy.

After the first successful deploy the URL is `https://em-virtual-lab.<subdomain>.workers.dev`
(the account's workers.dev subdomain is recorded in `.secrets/cf_subdomain_put.json`).

## Notes for the next session
- Local `wrangler` needed `npm i -D --no-save @cloudflare/workerd-windows-64@<workerd version>`
  on this machine (the platform binary was missing), otherwise wrangler exits with
  "The package @cloudflare/workerd-windows-64 could not be found".
- `dist/`, `.wrangler/` and `node_modules/` are git-ignored; the UI code is ~3.1k lines
  across src/state, src/render, src/lib, src/ui and src/i18n.
- No automated UI tests: the coverage config covers src/core only. UI verification is
  manual (see the checks above) — worth adding Playwright specs in tests/e2e later.
