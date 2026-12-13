# RESUME — EM Virtual Lab (Web port)

> Snapshot written after finding the shelved project (see session history, "پروژه متلب برخورد امواج").
> Purpose: resume exactly here when power/work resumes. Nothing about this project was ever deployed.

## Layout
- MATLAB original (complete, public):  `I:\Hermes\Cloudflare-Projects\em-virtual-lab-matlab`
  → remote `https://github.com/mmd-kad/em-virtual-lab` (main, clean, last commit 56e0a78)
- Web port (this dir, INCOMPLETE):    `I:\Hermes\Cloudflare-Projects\em-virtual-lab-web`
  → target: Cloudflare Worker `em-virtual-lab` (wrangler.jsonc, assets = ./dist)
  → GitHub repo `mmd-kad/em-virtual-lab-web` EXISTS but contains only the T1 scaffold commit (29ed962).
    The work in this folder was NEVER pushed, and there are ZERO GitHub Actions runs.

## What is actually DONE here
- `src/core/*.ts` — full physics port of MATLAB `core/`: solve, fields, standingWave, angleSweep,
  complex, constants, defaults, materials, presets  (9 files)
- `tests/` — unit + fuzz + golden (golden fixtures exported from MATLAB: tests/fixtures/matlab_golden.json),
  `tools/export_golden.m`, `tools/gen_icons.mjs`
- Build/PWA/CI scaffolding: package.json, vite.config.ts, wrangler.jsonc, .github/workflows/{ci,deploy}.yml,
  public/ (icons, _headers, 404.html), Wrangler deploy via wrangler-action + CLOUDFLARE_API_TOKEN/ACCOUNT_ID

## What is MISSING (this is why it cannot build or deploy)
- `src/main.tsx` — referenced by index.html but does not exist.
- `src/i18n/`, `src/render/`, `src/state/`, `src/ui/`, `src/ui/tabs/`, `src/ui/widgets/` — EMPTY directories.
  i.e. the whole UI/state/rendering layer was never written (or was lost). Physics core only.
- `tests/e2e/` — empty.
- `dist/` — no successful production build yet.

## Fixes applied on this snapshot (build blockers)
1. `src/core/angleSweep.ts` — `BrewsterSrc` was imported from `./defaults`; it actually lives in `./solve`.
   Import corrected. (verified: this was the tsc error)
2. `vite.config.ts` — `manualChunks` object form rejected by Vite 8 / rolldown types.
   Rewritten as a function: `manualChunks: (id) => id.includes('/katex/') ? 'katex' : undefined`.
3. Remaining build blocker: `Failed to resolve /src/main.tsx from index.html` → needs the UI layer.

## Test status (measured, not assumed)
`npm test` → 5 files: 2 passed, 3 failed.
- golden: 1 case only — TM dielectric th=60, eps=[2.25,1]: `Sz1` TS gives 0 vs MATLAB 1.08e-19
  (relative-tolerance artifact on a value ~ machine zero; needs an absolute-epsilon floor in `cmpNum`).
- unit `T7 limits`, unit `T10 angle sweep consistency`: failing.
- fuzz: `R+T=1` deviation 4.8e-9 vs threshold 1e-9; plus the 106-state matrix assertion.

## Next steps (in order, when resuming)
1. Decide UI scope: port of `gui/EM_VirtualLab.m` (7 tabs: media, coefficients, fields, standing wave,
   results, ...) into Preact + i18n (fa/en) + canvas/SVG render layer. This is the bulk of the remaining work.
2. Fix the 4 remaining test failures (see above); make `npm run build` green.
3. Create RESUME-critical secrets, then: `git remote add origin https://github.com/mmd-kad/em-virtual-lab-web.git`,
   push main → the existing deploy.yml runs ci + `wrangler deploy` → URL `https://em-virtual-lab.<account>.workers.dev`.
   (Alternative without GitHub: local `npx wrangler login` + `npm run cf:deploy`; no local wrangler auth exists today.)
4. Optional: custom domain + Persian landing text.
