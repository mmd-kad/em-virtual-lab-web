# EM Virtual Lab (web)

A plane electromagnetic wave hitting the boundary between two half-spaces,
simulated live in the browser: animated E/H field maps with ray geometry,
Fresnel coefficients, standing waves, Brewster incidence and total internal
reflection — for dielectric, lossy, magnetic and PEC media.

**Live:** https://lab.electromagnetism.workers.dev

![Laptop: field animation with oblique incidence](docs/img/laptop.png)
![Phone: compact layout with bottom sheet](docs/img/phone.png)

## Features

- **Field Animation** — layered canvases (static chrome + animated pixels)
  with geometry overlay (rays, normal, angle arcs, TE/TM glyph, evanescent
  band), probe by tap/drag, wheel/pinch zoom, quiver arrows, frame governor.
- **Media** — ε, μ, σ of both half-spaces with logarithmic steppers, unit
  selectors (Hz–THz, S/m ↔ mS/m), quick materials, swap, derived n, η, λ, α.
- **Standing Wave** — envelopes + instantaneous curve following the phase,
  labelled node/antinode markers, extrema table.
- **Coefficients vs Angle** — |Γ|, phase, |τ|, phase or R/T vs θᵢ for both
  polarizations, Brewster/critical markers with values, draggable θ cursor,
  compare + legend toggles, PNG export.
- **Results & Theory** — grouped numeric tables, copy/CSV export, KaTeX
  formulas with live values.
- Responsive shell (phone bottom sheet + nav, landscape rail, desktop
  sidebar), dark/light/system themes, first-visit onboarding with autoplay,
  help sheet, full keyboard/ARIA support, installable PWA (offline shell).

## Relation to the MATLAB original

This is the web port of the MATLAB simulator in
[mmd-kad/em-virtual-lab](https://github.com/mmd-kad/em-virtual-lab). The
physics core is a 1:1 TypeScript port (`src/core/`) and is golden-tested
against fixtures exported from MATLAB R2024a (see
[docs/VALIDATION.md](docs/VALIDATION.md)); the UI is rebuilt for the web:
Preact + signals, canvas rendering, container-query layout.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | typecheck + production build to `dist/` |
| `npm run preview` | serve the production build locally |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit/golden/fuzz suites |
| `npm run test:e2e` | Playwright end-to-end suite |
| `npm run cf:dev` / `npm run cf:deploy` | Wrangler local dev / deploy |

Deployment is automated: pushes to `main` run CI (including the Playwright
suite, with screenshots uploaded as artifacts) and then deploy the static
assets to Cloudflare Workers using the `CLOUDFLARE_API_TOKEN` /
`CLOUDFLARE_ACCOUNT_ID` repository secrets.

## Docs

- [Architecture](docs/ARCHITECTURE.md) — layers, data flow, layout system, performance.
- [Validation](docs/VALIDATION.md) — golden tolerances, fuzz properties, budgets.
- [Theory map](docs/THEORY_MAP.md) — where each formula group lives in the UI.
