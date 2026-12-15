# Architecture

EM Virtual Lab (web) is a static, fully client-side port of the MATLAB
plane-wave reflection simulator. There is no server API: the Cloudflare
Worker only serves the built assets, and all computation happens in the
browser.

## Layers

| Layer | Location | Role |
|---|---|---|
| Physics core | `src/core/` | Pure TypeScript port of the MATLAB core (`solve`, `fields`, `standingWave`, `angleSweep`, `complex`, `constants`, `defaults`, `materials`, `presets`). No DOM, no Preact. Golden- and fuzz-tested against MATLAB (see VALIDATION.md). **Treated as read-only during UI work.** |
| State | `src/state/` | Preact signals: validated parameter struct, derived computeds (single-angle solve, sweep, standing wave, field cache), transport clock, theme, tab/sheet state. All writes go through validated setters; a rejected write surfaces in the error banner and never corrupts state. |
| Render | `src/render/` | Canvas drawing: `fieldmap` (layered maps: static chrome + animated pixels), `plot` (line charts with markers/crosshair), `theme` (canvas palettes), `rich` (typeset markup for canvas text). |
| UI | `src/ui/` | Preact components: CSS-first responsive shell (container queries, one DOM, JS only for behaviour), the five tabs, widgets (fields with steppers + inline validation, segmented controls, sliders), help sheet, onboarding card. |
| Lib | `src/lib/` | Formatting (SI prefixes, significant digits), the text report builder, the theory formula list, media-query/resize hooks. |

## Data flow

```
user input ──► signals (validated params)
             ├─► scalar solve ──► result strip, live values, results tables
             ├─► angle sweep ───► sweep charts (both polarizations)
             ├─► standing wave ─► standing envelopes + extrema
             └─► phasor field cache ─► layered canvases (chrome + pixels)
transport clock (rAF, governor-adjusted grid) ─► pixel layer + phase readouts
```

Parameter changes recompute the derived computeds; the phasor cache is
memoized and shared by the maps, standing tab and probe.

## Layout system (B1)

One DOM for every viewport. `#app` is a container-query container named
`shell`; CSS decides placement per mode: compact (<600px, bottom sheet +
bottom nav), medium (600–1023px, overlay drawer, landscape phones get a
left icon rail), expanded (≥1024px, static control column, maps fill the
height). JS adds only behaviour (sheet snap, drawer flag, inert), never
layout decisions, so the first paint is already correct.

## Performance (B3/B6)

- Maps are two stacked canvases: static chrome (axes, colour bar, geometry
  overlay) redrawn only on resize/parameter/theme change, and an animated
  pixel layer (`putImageData` scaled) per frame.
- A frame governor measures draw time and steps the field grid down
  (241 → 121) under load; rendering pauses when hidden/off-screen.
- KaTeX and the four non-default tabs are lazy chunks; initial JS is
  ≤ 40 KB gzip with zero modulepreloads.

## Deployment

GitHub Actions: `ci.yml` (typecheck, lint, unit tests, build, Playwright
e2e + screenshot artifacts) gates `deploy.yml`, which builds and deploys
the static assets to Cloudflare Workers. The service worker precaches the
app shell (KaTeX fonts excluded); updates prompt via toast.

## Storage policy

`localStorage` holds exactly three keys: `emlab.theme`, `emlab.lastTab`,
`emlab.hasVisited`. No URL state, no parameter persistence.
