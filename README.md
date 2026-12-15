# EM Virtual Lab — Plane-Wave Reflection & Transmission Simulator

**شبیه‌ساز برخورد موج تخت الکترومغناطیس با مرز دی‌الکتریک/هادی، در مرورگر**

[![Live demo](https://img.shields.io/badge/Live-lab.electromagnetism.workers.dev-4693ff?style=for-the-badge)](https://lab.electromagnetism.workers.dev)
[![CI](https://github.com/mmd-kad/em-virtual-lab-web/actions/workflows/ci.yml/badge.svg)](https://github.com/mmd-kad/em-virtual-lab-web/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8?style=for-the-badge)

A plane electromagnetic wave strikes the boundary between two half-spaces.
This app simulates it live in the browser: animated E/H field maps with ray
geometry, Fresnel coefficients, standing waves, Brewster incidence and total
internal reflection — for dielectric, lossy, magnetic and PEC media.

**▶ [Open the live app](https://lab.electromagnetism.workers.dev)** ·
**[نسخه‌ی زنده](https://lab.electromagnetism.workers.dev)**

![Field animation at oblique incidence](docs/img/hero-desktop.png)

| Standing wave on a PEC (φ = 45°) | Coefficients vs angle |
|---|---|
| ![Standing wave on a perfect conductor](docs/img/standing-pec.png) | ![Coefficients vs angle sweep](docs/img/sweep.png) |

![Phone: compact layout with bottom sheet](docs/img/mobile.png)

---

## English

### What it is

An interactive teaching laboratory for the reflection and transmission of a
plane wave at a single planar interface. It is the web port of the MATLAB
simulator in [mmd-kad/em-virtual-lab](https://github.com/mmd-kad/em-virtual-lab):
the physics core (`src/core/`) is a 1:1 TypeScript port, golden-tested against
fixtures exported from MATLAB R2024a, so the numbers match the original to
numerical precision. The interface is rebuilt for the web — Preact + signals,
canvas rendering, and a container-query responsive shell — with no backend:
everything runs client-side as static assets on Cloudflare Workers.

### Features

- **Field Animation** — layered canvases (animated field pixels + static
  geometry chrome) with ray vectors, angle arcs, TE/TM glyph and medium
  pills; per-wave toggle chips (incident / reflected / transmitted), tap or
  drag probe with the local phasor, wheel/pinch zoom, field-vector quiver,
  component + window pickers in the transport-bar **Advanced** popover, and a
  frame governor that steps the grid down when the device is slow.
- **Media** — ε, μ, σ for both half-spaces with logarithmic steppers, unit
  selectors (Hz–THz, S/m ↔ mS/m), quick-material library, swap button and a
  derived-values card (n, η, λ, α, tan δ, skin depth).
- **Standing Wave** — ±envelopes with the instantaneous curve drawn from the
  same phasors as the animation (`core/fields.ts`), so nodes stay pinned and
  the curve breathes in place; labelled node/antinode markers, extrema table,
  hover crosshair, PNG export.
- **Coefficients vs Angle** — |Γ|, phase(Γ), |τ|, phase(τ) or R/T versus θᵢ
  for both polarizations, Brewster and critical-angle markers with values,
  draggable θ cursor, TE/TM compare and legend toggles, PNG export.
- **Results & Theory** — grouped numeric tables, CSV export, and the formula
  panel (KaTeX) with live substituted values highlighted.
- Ten classic presets (partial reflection, Brewster, TIR, PEC, lossy FR-4,
  seawater, magnetic Brewster…) each with a one-line lesson.
- Responsive shell: phone bottom sheet + tab bar, landscape rail, tablet
  drawer, desktop sidebar; dark / light / system themes.
- Installable PWA with offline shell, first-visit onboarding, help sheet,
  full keyboard + ARIA support, and polite screen-reader announcements of
  θᵢ, |Γ|, R and play state.

### Physics notes

- Time convention `e^{+jωt}` throughout; `Im(kz) < 0` means decay toward +z
  everywhere, including the TIR evanescent branch
  (`cos θt = −j√((n₁/n₂·sinθᵢ)² − 1)`).
- Fresnel coefficients in η-form, with `τ_TE = 1 + Γ_TE` and
  `1 + Γ_TM = τ_TM·cosθt/cosθi`.
- Transmitted power `T` is the Poynting flux crossing `z = 0`, so `R + T = 1`
  holds exactly in every regime, including lossy medium 2.
- The standing-wave instantaneous curve is `Re{phasor·e^{jφ}}` from
  `fieldsAt` — the propagating factor `e^{−jkz·z}` is part of the phasor, so
  the curve oscillates *between* ±envelope with pinned nodes (B-17).
- SWR is reported as `n/a (lossy)` when medium 1 is lossy, where it is not
  defined.

### Keyboard shortcuts

| Key | Action |
|---|---|
| `Space` | Play / pause |
| `←` / `→` | Phase ∓ / ± 5° |
| `R` | Reset phase to 0 |
| `Esc` | Close help / drawer / probe, exit fullscreen |
| `←` / `→` on tabs | Move between tabs (ARIA tab pattern) |

### Run locally

Requires Node 22 (see `.nvmrc`).

```bash
npm ci
npm run dev        # Vite dev server
npm run build      # typecheck + production build to dist/
npm run preview    # serve the production build
npm run cf:dev     # Wrangler local dev (Worker `lab`)
npm run cf:deploy  # deploy to Cloudflare Workers
```

### Tests

```bash
npm run typecheck  # tsc --noEmit
npm run lint       # ESLint
npm test           # Vitest: unit + MATLAB golden fixtures + fuzz parity
npm run test:e2e   # Playwright end-to-end suite (shell, plots, a11y, PWA)
```

See [docs/VALIDATION.md](docs/VALIDATION.md) for tolerances, fuzz properties
and performance budgets.

### Project structure

```
src/
  core/        Physics core — 1:1 MATLAB port (solve, fields, standingWave,
               angleSweep, presets, materials). Sacred: verified by the
               golden fixtures, never edited for UI work.
  render/      Canvas field maps, plots and themes
  ui/          Shell (App), controls, tabs (Animation/Media/Standing/
               Sweep/Results), widgets, icons
  state/       Reactive store (Preact signals)
  lib/         Theory formulas, formatting helpers
  i18n/        en.ts — single source of every UI string
tests/
  golden/      MATLAB R2024a fixture comparisons
  unit/        Fuzz + property suites
  e2e/         Playwright acceptance specs (b1…b7, review, markup, a11y…)
docs/
  ARCHITECTURE.md   Layers, data flow, layout system, performance
  THEORY_MAP.md     Where each formula group lives in the UI
  VALIDATION.md     Tolerances, budgets, verification method
.github/workflows/  CI (typecheck/lint/unit/e2e) + Cloudflare deploy on push to main
```

### Deployment

Everything is static and client-side. Pushes to `main` run CI (including the
full Playwright suite, with screenshots uploaded as artifacts) and then deploy
`dist/` to Cloudflare Workers (`lab.electromagnetism.workers.dev`) using the
`CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` repository secrets.

### License & author

MIT — see [LICENSE](LICENSE). Built by
[mmd-kad](https://github.com/mmd-kad). MATLAB original:
[mmd-kad/em-virtual-lab](https://github.com/mmd-kad/em-virtual-lab).

---

## فارسی

### معرفی

یک آزمایشگاه آموزشی تعاملی برای برخورد و عبور موج تخت الکترومغناطیس با یک
مرز تخت بین دو نیم‌فضا. این پروژه نسخه‌ی وب شبیه‌ساز متلب در
[mmd-kad/em-virtual-lab](https://github.com/mmd-kad/em-virtual-lab) است:
هسته‌ی فیزیک (`src/core/`) پورت یک‌به‌یک TypeScript است و با فیکسچرهایی که
از MATLAB R2024a خروجی گرفته شده‌اند تست طلایی (golden) می‌شود؛ پس اعداد با
اصل متلب تا دقت عددی یکی‌اند. رابط کاربری برای وب از نو ساخته شده —
Preact + سیگنال‌ها، رندر کانوس و چیدمان واکنش‌گرا با container query — و هیچ
سروری در کار نیست: همه‌چیز به‌صورت استاتیک روی Cloudflare Workers اجرا می‌شود.

### قابلیت‌ها

- **انیمیشن میدان (Field Animation)** — کانوس دولایه (پیکسل‌های میدان +
  لایه‌ی ثابت هندسه) با بردارهای پرتو، کمان زاویه، نماد TE/TM و برچسب محیط‌ها؛
  چیپ‌های روشن/خاموش موج‌ها (فرودی/بازتابی/عبوری)، پروب لمسی/درگ با فازور
  محلی، زوم با اسکرول/پینچ، پیکان‌های بردار میدان (quiver)، انتخاب کامپوننت و
  پنجره در پاپ‌اور **Advanced** کنار دکمه‌های پخش، و گاورنر فریم که در
  دستگاه‌های ضعیف گرید را سبک‌تر می‌کند.
- **محیط‌ها (Media)** — پارامترهای ε، μ، σ هر دو نیم‌فضا با استپر لگاریتمی،
  انتخاب واحد (Hz تا THz و S/m ↔ mS/m)، کتابخانه‌ی مواد آماده، دکمه‌ی جابه‌جایی
  و کارت مقادیر مشتق‌شده (n، η، λ، α، tan δ و عمق پوستی).
- **موج ایستاده (Standing Wave)** — پوش‌های ± همراه با منحنی لحظه‌ای که از
  همان فازورهای تب انیمیشن (`core/fields.ts`) کشیده می‌شود؛ پس نودها سر جایشان
  ثابت می‌مانند و منحنی درجا نفس می‌کشد. مارکرهای نود/آنتی‌نود برچسب‌دار،
  جدول اکسترماها، کراس‌هیر هاور و خروجی PNG.
- **ضرایب برحسب زاویه (Coefficients vs Angle)** — نمودارهای |Γ|، فاز Γ، |τ|،
  فاز τ یا R/T برحسب θᵢ برای هر دو قطبش، مارکر زاویه‌ی بروستر و بحرانی با
  مقدار، کرسر θ قابل‌درگ، مقایسه و لجند TE/TM و خروجی PNG.
- **نتایج و تئوری (Results & Theory)** — جدول‌های عددی گروه‌بندی‌شده، خروجی
  CSV و پنل فرمول‌ها (KaTeX) با مقادیر زنده‌ی جایگذاری‌شده و هایلایت‌شده.
- ده پریست کلاسیک (بازتاب جزئی، بروستر، TIR، PEC، FR-4 اتلافی، آب دریا،
  بروستر مغناطیسی…) که هرکدام یک درس یک‌خطی دارند.
- شل واکنش‌گرا: شیت پایینی + نوار تب در موبایل، ریل در لنداسکیپ، کشوی تبلت و
  سایدبار دسکتاپ؛ تم تاریک/روشن/سیستم.
- PWA قابل نصب با شل آفلاین، راهنمای شروع اولین بازدید، شیت کمک، پشتیبانی کامل
  از صفحه‌کلید و ARIA و اعلام صوتی وضعیت برای اسکرین‌ریدر (θᵢ، ‎|Γ|‎، R و پخش/توقف).

### نکات فیزیک

- قرارداد زمانی در همه‌جا `e^{+jωt}` است؛ «Im(kz) < 0» یعنی میرایی به سمت +z
  در همه‌ی رژیم‌ها، از جمله شاخه‌ی اوانسنت در TIR.
- ضرایب فرنل به فرم η نوشته شده‌اند، با روابط `τ_TE = 1 + Γ_TE` و
  `1 + Γ_TM = τ_TM·cosθt/cosθi`.
- توان عبوری T شار پوینتینگ عبوری از مرز `z = 0` است؛ پس `R + T = 1` در همه‌ی
  رژیم‌ها (حتی محیط ۲ اتلافی) دقیقاً برقرار است.
- منحنی لحظه‌ای موج ایستاده از `Re{phasor·e^{jφ}}` با فازورهای `fieldsAt`
  ساخته می‌شود؛ فاکتور انتشار `e^{−jkz·z}` جزئی از فازور است و منحنی بین
  پوش‌های ± با نودهای ثابت نوسان می‌کند (B-17).
- وقتی محیط ۱ اتلافی است، SWR به‌صورت «n/a (lossy)» گزارش می‌شود چون در آن
  ناحیه تعریف نمی‌شود.

### میانبرهای صفحه‌کلید

| کلید | کار |
|---|---|
| `Space` | پخش / مکث |
| `←` / `→` | فاز ‎∓/± 5°‎ |
| `R` | ریست فاز به ‎0‎ |
| `Esc` | بستن کمک/کشو/پروب و خروج از فول‌اسکرین |
| `←` / `→` روی تب‌ها | جابه‌جایی بین تب‌ها (الگوی ARIA) |

### اجرای محلی

نیازمند Node 22 (فایل `.nvmrc` را ببینید).

```bash
npm ci
npm run dev        # سرور توسعه‌ی Vite
npm run build      # تایپ‌چک + بیلد نهایی در dist/
npm run preview    # اجرای بیلد نهایی روی لوکال
npm run cf:dev     # توسعه‌ی لوکال با Wrangler (ورکر lab)
npm run cf:deploy  # دیپلوی روی Cloudflare Workers
```

### تست‌ها

```bash
npm run typecheck  # ‎tsc --noEmit‎
npm run lint       # لینت ESLint
npm test           # Vitest: یونیت + فیکسچر طلایی متلب + فاز
npm run test:e2e   # سوئیت سرتاسری Playwright (شل، نمودارها، دسترس‌پذیری، PWA)
```

جزئیات تلرانس‌ها و بودجه‌های کارایی در [docs/VALIDATION.md](docs/VALIDATION.md).

### ساختار پروژه

```
src/
  core/        هسته‌ی فیزیک — پورت یک‌به‌یک متلب (solve، fields، standingWave،
               angleSweep، پریست‌ها، مواد). خط قرمز: با فیکسچر طلایی راستی‌آزمایی می‌شود.
  render/      نقشه‌های میدانی کانوس، نمودارها و تم‌ها
  ui/          شل (App)، کنترل‌ها، تب‌ها (انیمیشن/محیط/موج ایستاده/سویپ/نتایج)، ویجت‌ها و آیکن‌ها
  state/       استور واکنشی (سیگنال‌های Preact)
  lib/         فرمول‌های تئوری و ابزارهای فرمت‌بندی
  i18n/        en.ts — منبع یگانه‌ی همه‌ی رشته‌های رابط کاربری
tests/
  golden/      مقایسه با فیکسچرهای MATLAB R2024a
  unit/        سوئیت‌های فاز و ویژگی‌ها
  e2e/         اسپک‌های پذیرش Playwright ‏(b1…b7 و review و markup و a11y…)
docs/
  ARCHITECTURE.md   لایه‌ها، جریان داده، سیستم چیدمان و کارایی
  THEORY_MAP.md     هر گروه فرمول در رابط کجا زندگی می‌کند
  VALIDATION.md     تلرانس‌ها، بودجه‌ها و روش راستی‌آزمایی
.github/workflows/  ‏CI (تایپ‌چک/لینت/یونیت/e2e) + دیپلوی کلادفلر روی پوش به main
```

### استقرار

همه‌چیز استاتیک و سمت کاربر است. پوش به `main` ابتدا CI را اجرا می‌کند
(شامل سوئیت کامل Playwright با آپلود اسکرین‌شات‌ها به‌عنوان آرتیفکت) و سپس
`dist/` را با سکرت‌های `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID` روی
Cloudflare Workers دیپلوی می‌کند (`lab.electromagnetism.workers.dev`).

### مجوز و سازنده

مجوز MIT — فایل [LICENSE](LICENSE) را ببینید. سازنده:
[mmd-kad](https://github.com/mmd-kad). نسخه‌ی متلب:
[mmd-kad/em-virtual-lab](https://github.com/mmd-kad/em-virtual-lab).
