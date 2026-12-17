/**
 * Field-map renderer for the animation tab.
 *
 * The physics is already in the phasor cache (src/core/fields.ts): a frame is
 * `Re(phasor) cos(phi) - Im(phasor) sin(phi)` for the selected component, or the
 * envelope `|phasor|` for the magnitude maps. Nothing is recomputed per frame
 * except that multiply-add and the colour lookup, which is what makes 60 fps
 * possible on a 241 x 241 grid.
 *
 * Display convention (CONTRACT.md, D2): medium 1 (z < 0) is drawn on TOP, so the
 * canvas y axis runs from z_min = -0.75 win_z at the top to z_max = +0.25 win_z
 * at the bottom, and the interface sits at 75 % of the height.
 */
import type { FieldCache } from '../core/fields';
import type { CompKey } from '../state/store';
import { fit } from './plot';
import { FONT_SMALL, T } from './theme';
import { drawRich, drawRichText, parseRich, richTextWidth } from './rich';
import { eng } from '../lib/format';

export interface MapSource {
  Nx: number;
  Nz: number;
  re: Float32Array;
  im: Float32Array;
  /** false => magnitude map (no sign, no time dependence). */
  signed: boolean;
  /** Full-scale value for the signed map, maximum value for a magnitude map. */
  scale: number;
  label: string;
  unit: string;
  lambda0: number;
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  in2: Uint8Array;
}

export interface Quiver {
  reX: Float32Array;
  imX: Float32Array;
  reZ: Float32Array;
  imZ: Float32Array;
}

const cache = new WeakMap<MapSource, { canvas: HTMLCanvasElement; data: ImageData }>();

/** Build a display source from the phasor cache for one component. */
export function mapSource(ph: FieldCache, comp: CompKey, field: 'E' | 'H'): MapSource {
  const S = ph.S;
  const arrays = field === 'E' ? ph.E : ph.H;
  const signed = comp !== 'mag';
  const k: 'x' | 'y' | 'z' = comp === 'mag' ? 'y' : comp;
  const re = signed ? arrays.re[k] : new Float32Array(arrays.re.x.length);
  const im = signed ? arrays.im[k] : new Float32Array(arrays.re.x.length);
  let scale: number;
  if (signed) {
    // Scale from the SELECTED component's own envelope maximum, measured on the
    // array. The per-component limits in the cache are normalised to 1 when a
    // component is identically zero (H_z at normal incidence), so using them
    // directly would stretch a map of ±0.003 onto ±1 and wash the pattern out
    // into the middle of the diverging palette.
    let m = 0;
    for (let i = 0; i < re.length; i++) {
      const v = Math.hypot(re[i]!, im[i]!);
      if (v > m) m = v;
    }
    scale = m > 0 ? m : 1;
  } else {
    scale = 1e-30;
    const n = arrays.re.x.length;
    for (let i = 0; i < n; i++) {
      const m = Math.hypot(arrays.re.x[i]!, arrays.im.x[i]!, arrays.re.y[i]!, arrays.im.y[i]!, arrays.re.z[i]!, arrays.im.z[i]!);
      re[i] = m;
      if (m > scale) scale = m;
    }
  }
  const unit = field === 'E' ? 'V/m' : 'A/m';
  const name = comp === 'mag' ? `|${field}|` : `${field}_{${comp}}`;
  const wx = S.P.view.win_x * S.lambda0;
  const wz = S.P.view.win_z * S.lambda0;
  return {
    Nx: ph.Nx,
    Nz: ph.Nz,
    re,
    im,
    signed,
    scale,
    label: name,
    unit,
    lambda0: S.lambda0,
    xMin: -wx / 2,
    xMax: wx / 2,
    zMin: -0.75 * wz,
    zMax: 0.25 * wz,
    in2: ph.in2,
  };
}

/* ------------------------------------------------------------------ colours */

const lutCache = new Map<string, Uint8ClampedArray>();

function ramp(stops: Array<[number, number, number]>, n = 256): Uint8ClampedArray {
  const out = new Uint8ClampedArray(n * 3);
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (stops.length - 1);
    const i0 = Math.floor(t);
    const i1 = Math.min(stops.length - 1, i0 + 1);
    const f = t - i0;
    const a = stops[i0]!;
    const b = stops[i1]!;
    out[i * 3] = a[0] + (b[0] - a[0]) * f;
    out[i * 3 + 1] = a[1] + (b[1] - a[1]) * f;
    out[i * 3 + 2] = a[2] + (b[2] - a[2]) * f;
  }
  return out;
}

/** Diverging blue - dark - red, so the sign of the instantaneous field reads. */
const DIVERGING: Array<[number, number, number]> = [
  [40, 84, 200],
  [70, 130, 230],
  [140, 190, 255],
  [225, 232, 245],
  [255, 190, 140],
  [235, 120, 60],
  [170, 40, 40],
];

/** Sequential map for the magnitude panels. */
const SEQUENTIAL: Array<[number, number, number]> = [
  [8, 10, 20],
  [30, 24, 70],
  [70, 30, 110],
  [120, 40, 120],
  [175, 60, 110],
  [220, 100, 70],
  [250, 160, 60],
  [255, 225, 140],
];

function lut(signed: boolean): Uint8ClampedArray {
  const key = signed ? 'div' : 'seq';
  let l = lutCache.get(key);
  if (!l) {
    l = ramp(signed ? DIVERGING : SEQUENTIAL);
    lutCache.set(key, l);
  }
  return l;
}

function imgFor(src: MapSource): { canvas: HTMLCanvasElement; data: ImageData } {
  let c = cache.get(src);
  if (!c) {
    const canvas = document.createElement('canvas');
    canvas.width = src.Nx;
    canvas.height = src.Nz;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    const data = ctx.createImageData(src.Nx, src.Nz);
    data.data.fill(255);
    c = { canvas, data };
    cache.set(src, c);
  }
  return c;
}

export interface GeomOpts {
  pol: 'TE' | 'TM';
  thetaIDeg: number;
  /** NaN when there is no transmitted ray (TIR / PEC). */
  thetaTDeg: number;
  tir: boolean;
  /** Evanescent 1/e depth in metres (TIR only). */
  deltaM: number;
}

export interface ProbePoint {
  /** CSS-pixel position inside the canvas. */
  px: number;
  py: number;
}

export interface MapOpts {
  quiver?: Quiver;
  /** Colour-bar caption, e.g. "E_y [V/m]". Markup is allowed (item 7). */
  caption?: string;
  /** Geometry overlay (M-04): rays, normal, arcs, polarization glyph. */
  geom?: GeomOpts;
  /** Probe marker position (CSS px), drawn by the pixel layer. */
  probe?: ProbePoint | null;
  /** Horizontal colour bar under the plot (compact shell only, M-02). */
  compactBar?: boolean;
}

export interface MapGeom {
  l: number;
  t: number;
  pw: number;
  ph: number;
  w: number;
  h: number;
  compact: boolean;
  cbLabels: string[];
  cb: { x: number; y: number; w: number; h: number; horiz: boolean };
}

/** Rounded rectangle with a plain-rect fallback for older canvas builds. */
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

/**
 * Plot geometry shared by the chrome layer, the pixel layer and the probe
 * (M-01/M-02): on a narrow canvas the colour bar moves under the plot as a
 * thin horizontal bar; labels are SI-prefixed ("3.19 mA/m").
 */
export function mapGeom(w: number, h: number, src: MapSource, ctx: CanvasRenderingContext2D, compactBar = false): MapGeom {
  const compact = compactBar;
  const cbLabels = src.signed ? [eng(src.scale, src.unit), '0', eng(-src.scale, src.unit)] : [eng(src.scale, src.unit), '0'];
  ctx.font = FONT_SMALL;
  const cbLabelW = Math.max(...cbLabels.map((l) => ctx.measureText(l).width));
  const cbw = 6;
  const m = compact
    ? { l: 54, r: 16, t: 26, b: 60 }
    : { l: 54, r: Math.ceil(cbw + cbLabelW + 20), t: 26, b: 30 };
  const pw = Math.max(10, w - m.l - m.r);
  const ph = Math.max(10, h - m.t - m.b);
  const cb = compact
    ? { x: m.l, y: m.t + ph + 20, w: pw * 0.72, h: 6, horiz: true }
    : { x: m.l + pw + 10, y: m.t + ph * 0.14, w: cbw, h: ph * 0.72, horiz: false };
  return { l: m.l, t: m.t, pw, ph, w, h, compact, cbLabels, cb };
}

function drawPixelsInternal(
  ctx: CanvasRenderingContext2D,
  g: MapGeom,
  src: MapSource,
  phase: number,
  opts: MapOpts,
): void {
  const { w, h } = g;
  ctx.fillStyle = T.panel;
  ctx.fillRect(0, 0, w, h);

  const { canvas: off, data } = imgFor(src);
  const px = data.data;
  const l = lut(src.signed);
  const cos = Math.cos(phase);
  const sin = Math.sin(phase);
  const inv = 1 / (src.scale || 1);
  const n = src.Nx * src.Nz;
  if (src.signed) {
    for (let i = 0; i < n; i++) {
      const v = (src.re[i]! * cos - src.im[i]! * sin) * inv;
      const t = v < -1 ? 0 : v > 1 ? 1 : (v + 1) * 0.5;
      const ci = (t * 255) | 0;
      const o = i * 4;
      px[o] = l[ci * 3]!;
      px[o + 1] = l[ci * 3 + 1]!;
      px[o + 2] = l[ci * 3 + 2]!;
      px[o + 3] = 255;
    }
  } else {
    for (let i = 0; i < n; i++) {
      const v = src.re[i]! * inv;
      const t = v < 0 ? 0 : v > 1 ? 1 : v;
      const ci = (t * 255) | 0;
      const o = i * 4;
      px[o] = l[ci * 3]!;
      px[o + 1] = l[ci * 3 + 1]!;
      px[o + 2] = l[ci * 3 + 2]!;
      px[o + 3] = 255;
    }
  }
  off.getContext('2d')?.putImageData(data, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, 0, 0, src.Nx, src.Nz, g.l, g.t, g.pw, g.ph);

  const zSpan = src.zMax - src.zMin;
  const yOf = (z: number): number => g.t + ((z - src.zMin) / zSpan) * g.ph;
  const xOf = (x: number): number => g.l + ((x - src.xMin) / (src.xMax - src.xMin)) * g.pw;

  // ---- quiver (in-plane E, TM only) — phase dependent, hence pixel layer.
  // The arrows carry their own direction, so they are drawn over a |E| map as
  // well: requiring a signed component map hid them exactly when the reader was
  // looking at |E| with near-normal TM incidence (m7).
  if (opts.quiver) {
    const { reX, imX, reZ, imZ } = opts.quiver;
    const stride = Math.max(6, Math.round(src.Nx / 22));
    let maxMag = 1e-30;
    for (let j = 0; j < src.Nz; j += stride) {
      for (let i = 0; i < src.Nx; i += stride) {
        const q = j * src.Nx + i;
        const vx = reX[q]! * cos - imX[q]! * sin;
        const vz = reZ[q]! * cos - imZ[q]! * sin;
        maxMag = Math.max(maxMag, Math.hypot(vx, vz));
      }
    }
    const cell = g.pw / Math.ceil(src.Nx / stride);
    ctx.strokeStyle = T.overlaySoft;
    ctx.fillStyle = T.overlaySoft;
    ctx.lineWidth = 1;
    for (let j = 0; j < src.Nz; j += stride) {
      const z = src.zMin + (j / (src.Nz - 1)) * zSpan;
      for (let i = 0; i < src.Nx; i += stride) {
        const q = j * src.Nx + i;
        const vx = reX[q]! * cos - imX[q]! * sin;
        const vz = reZ[q]! * cos - imZ[q]! * sin;
        const mag = Math.hypot(vx, vz);
        if (mag < 1e-3 * maxMag) continue;
        const x = src.xMin + (i / (src.Nx - 1)) * (src.xMax - src.xMin);
        const cx = xOf(x);
        const cy = yOf(z);
        const ux = (vx / maxMag) * cell * 0.9;
        const uz = (vz / maxMag) * cell * 0.9;
        ctx.beginPath();
        ctx.moveTo(cx - ux / 2, cy - uz / 2);
        ctx.lineTo(cx + ux / 2, cy + uz / 2);
        ctx.stroke();
        const hx = cx + ux / 2;
        const hz = cy + uz / 2;
        const a = Math.atan2(uz, ux);
        const hl = 3;
        ctx.beginPath();
        ctx.moveTo(hx, hz);
        ctx.lineTo(hx - hl * Math.cos(a - 0.4), hz - hl * Math.sin(a - 0.4));
        ctx.lineTo(hx - hl * Math.cos(a + 0.4), hz - hl * Math.sin(a + 0.4));
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // ---- probe marker
  if (opts.probe) {
    const { px: pxp, py: pyp } = opts.probe;
    ctx.save();
    ctx.strokeStyle = T.overlay;
    ctx.fillStyle = T.overlay;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pxp - 9, pyp);
    ctx.lineTo(pxp + 9, pyp);
    ctx.moveTo(pxp, pyp - 9);
    ctx.lineTo(pxp, pyp + 9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pxp, pyp, 5, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }
}

/** Geometry overlay (M-04): dashed normal, k_i/k_r/k_t arrows, angle arcs, glyph. */
function drawGeometry(ctx: CanvasRenderingContext2D, g: MapGeom, src: MapSource, geom: GeomOpts): void {
  const { l: ml, t: mt, pw, ph } = g;
  const zSpan = src.zMax - src.zMin;
  const yOf = (z: number): number => mt + ((z - src.zMin) / zSpan) * ph;
  const xOf = (x: number): number => ml + ((x - src.xMin) / (src.xMax - src.xMin)) * pw;
  const O = { x: xOf(0), y: yOf(0) };
  const L = 0.42 * src.lambda0;
  const rad = Math.PI / 180;
  const si = Math.sin(geom.thetaIDeg * rad);
  const ci = Math.cos(geom.thetaIDeg * rad);

  const arrow = (from: { x: number; y: number }, to: { x: number; y: number }, color: string): void => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    const a = Math.atan2(to.y - from.y, to.x - from.x);
    const hl = 8;
    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - hl * Math.cos(a - 0.42), to.y - hl * Math.sin(a - 0.42));
    ctx.lineTo(to.x - hl * Math.cos(a + 0.42), to.y - hl * Math.sin(a + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const label = (text: string, x: number, y: number): void => {
    const wdt = richTextWidth(ctx, text, { size: 11, color: T.text }) + 8;
    ctx.fillStyle = T.plate;
    rr(ctx, x - wdt / 2, y - 8, wdt, 16, 3);
    ctx.fill();
    drawRichText(ctx, parseRich(text), x, y, { size: 11, color: T.text, baseline: 'middle', align: 'center', family: undefined });
  };

  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = T.overlaySoft;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(O.x, mt);
  ctx.lineTo(O.x, mt + ph);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const nearNormal = geom.thetaIDeg < 3;
  const pKiStart = { x: xOf(-si * L), y: yOf(-ci * L) };
  const pKrEnd = { x: xOf(si * L), y: yOf(-ci * L) };
  arrow(pKiStart, O, T.overlay);
  arrow(O, pKrEnd, T.overlay);
  label('*k*_{i}', pKiStart.x + (nearNormal ? -26 : -4), pKiStart.y - 10);
  label('*k*_{r}', pKrEnd.x + (nearNormal ? 26 : 4), pKrEnd.y - 10);

  const hasKt = Number.isFinite(geom.thetaTDeg) && !geom.tir;
  if (hasKt) {
    const st = Math.sin(geom.thetaTDeg * rad);
    const ct = Math.cos(geom.thetaTDeg * rad);
    const pKtEnd = { x: xOf(st * L), y: yOf(ct * L) };
    arrow(O, pKtEnd, T.accent);
    label('*k*_{t}', pKtEnd.x + 6, pKtEnd.y + 12);
  }

  // angle arcs: θi between upward normal and the incident ray (west side),
  // θt between downward normal and the transmitted ray (east side)
  const arcTo = (toPt: { x: number; y: number }, fromAngle: number, color: string): void => {
    const a1 = Math.atan2(toPt.y - O.y, toPt.x - O.x);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(O.x, O.y, 30, fromAngle, a1, true);
    ctx.stroke();
    ctx.restore();
  };
  if (nearNormal) {
    // collinear rays: arcs are meaningless; park the labels either side
    label('*θ*_{i}', O.x - 40, O.y - 26);
    if (hasKt) label('*θ*_{t}', O.x + 40, O.y + 30);
  } else {
    arcTo(pKiStart, -Math.PI / 2, T.overlay);
    label('*θ*_{i}', O.x - 36, O.y - 30);
    if (hasKt) {
      const st = Math.sin(geom.thetaTDeg * rad);
      const ct = Math.cos(geom.thetaTDeg * rad);
      const pKtEnd = { x: xOf(st * L), y: yOf(ct * L) };
      arcTo(pKtEnd, Math.PI / 2, T.accent);
      label('*θ*_{t}', O.x + st * 46 + 10, O.y + ct * 46 + 4);
    }
  }

  // TIR evanescent band (1/e depth δ below the interface)
  if (geom.tir && Number.isFinite(geom.deltaM) && geom.deltaM > 0) {
    const yD = Math.min(mt + ph, yOf(geom.deltaM));
    ctx.save();
    ctx.fillStyle = 'rgba(240, 180, 60, 0.16)';
    ctx.fillRect(ml, O.y, pw, Math.max(0, yD - O.y));
    ctx.strokeStyle = 'rgba(240, 180, 60, 0.55)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(ml, yD);
    ctx.lineTo(ml + pw, yD);
    ctx.stroke();
    ctx.restore();
    label(`evanescent *δ* = ${eng(geom.deltaM, 'm')}`, ml + pw / 2, Math.min(mt + ph - 12, yD + 12));
  }

  // polarization glyph, top-right inside medium 1
  const gx = ml + pw - 52;
  const gy = mt + 20;
  ctx.save();
  if (geom.pol === 'TE') {
    ctx.strokeStyle = T.overlay;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(gx, gy, 8, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = T.overlay;
    ctx.beginPath();
    ctx.arc(gx, gy, 2.2, 0, 2 * Math.PI);
    ctx.fill();
  } else {
    ctx.strokeStyle = T.overlay;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx - 9, gy);
    ctx.lineTo(gx + 9, gy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx + 9, gy);
    ctx.lineTo(gx + 3, gy - 4);
    ctx.lineTo(gx + 3, gy + 4);
    ctx.closePath();
    ctx.fillStyle = T.overlay;
    ctx.fill();
  }
  ctx.restore();
  label(geom.pol, gx + 24, gy + 1);
}

function drawChromeInternal(ctx: CanvasRenderingContext2D, g: MapGeom, src: MapSource, opts: MapOpts): void {
  const { l: ml, t: mt, pw, ph, h } = g;
  const zSpan = src.zMax - src.zMin;
  const yOf = (z: number): number => mt + ((z - src.zMin) / zSpan) * ph;
  const xOf = (x: number): number => ml + ((x - src.xMin) / (src.xMax - src.xMin)) * pw;

  // ---- interface: stronger line plus a "z = 0" tag at the right end
  const y0 = yOf(0);
  ctx.save();
  ctx.strokeStyle = T.overlay;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(ml, y0);
  ctx.lineTo(ml + pw, y0);
  ctx.stroke();
  ctx.restore();
  ctx.font = FONT_SMALL;
  const zTag = 'z = 0';
  const zTagW = ctx.measureText(zTag).width + 8;
  ctx.fillStyle = T.plate;
  rr(ctx, ml + pw - zTagW - 4, y0 - 7, zTagW, 14, 3);
  ctx.fill();
  ctx.fillStyle = T.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(zTag, ml + pw - zTagW, y0 + 1);

  ctx.strokeStyle = T.axis;
  ctx.lineWidth = 1;
  ctx.strokeRect(ml, mt, pw, ph);

  if (opts.geom) drawGeometry(ctx, g, src, opts.geom);

  // ---- medium labels on a dark pill so they stay readable over red/orange bands
  const pill = (text: string, top: boolean): void => {
    const size = 11;
    const parts = parseRich(text);
    const tw = richTextWidth(ctx, text, { size, color: T.text });
    const boxW = tw + 10;
    const boxH = 16;
    const bx = ml + 5;
    const by = top ? mt + 4 : mt + ph - boxH - 4;
    ctx.fillStyle = T.plate;
    rr(ctx, bx, by, boxW, boxH, 3);
    ctx.fill();
    drawRichText(ctx, parts, bx + 5, by + boxH / 2, { size, color: T.text, baseline: 'middle', family: undefined });
  };
  pill('medium 1  (*z* < 0)', true);
  pill('medium 2  (*z* > 0)', false);

  // ---- ticks in wavelengths (rich text: x / lambda_0)
  ctx.fillStyle = T.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const frac of [-0.5, -0.25, 0, 0.25, 0.5]) {
    const xv = frac * (src.xMax - src.xMin);
    const p = xOf(xv);
    if (p < ml - 1 || p > ml + pw + 1) continue;
    ctx.fillText(`${Number((xv / src.lambda0).toFixed(2))}`, p, mt + ph + 4);
  }
  ctx.save();
  ctx.translate(11, mt + ph / 2);
  ctx.rotate(-Math.PI / 2);
  drawRich(ctx, '*z* / *λ*_{0}', 0, 0, {
    size: 11, color: T.muted, align: 'center', baseline: 'middle',
  });
  ctx.restore();
  drawRich(ctx, '*x* / *λ*_{0}', ml + pw / 2, h - 3, {
    size: 11, color: T.muted, align: 'center', baseline: 'alphabetic',
  });

  // ---- colour bar (vertical, or horizontal under the plot when compact)
  const { cb, cbLabels } = g;
  const grad = cb.horiz ? ctx.createLinearGradient(cb.x, 0, cb.x + cb.w, 0) : ctx.createLinearGradient(0, cb.y + cb.h, 0, cb.y);
  const stops = src.signed ? DIVERGING : SEQUENTIAL;
  for (let i = 0; i < stops.length; i++) {
    const c = stops[i]!;
    grad.addColorStop(i / (stops.length - 1), `rgb(${c[0]},${c[1]},${c[2]})`);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(cb.x, cb.y, cb.w, cb.h);
  ctx.strokeStyle = T.axis;
  ctx.strokeRect(cb.x, cb.y, cb.w, cb.h);
  ctx.fillStyle = T.muted;
  ctx.font = FONT_SMALL;
  if (cb.horiz) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(cbLabels[cbLabels.length - 1]!, cb.x, cb.y + cb.h + 3);
    ctx.fillText('0', cb.x + cb.w / 2, cb.y + cb.h + 3);
    ctx.textAlign = 'right';
    ctx.fillText(cbLabels[0]!, cb.x + cb.w, cb.y + cb.h + 3);
  } else {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cbLabels[0]!, cb.x + cb.w + 4, cb.y);
    ctx.fillText('0', cb.x + cb.w + 4, cb.y + cb.h / 2);
    ctx.fillText(cbLabels[2] ?? cbLabels[1]!, cb.x + cb.w + 4, cb.y + cb.h);
  }

  // ---- caption (rich: real subscripts)
  ctx.fillStyle = T.text;
  drawRich(ctx, opts.caption ?? `${src.label} [${src.unit}]`, ml, 6, {
    size: 13, color: T.text, weight: 600, baseline: 'top',
  });
}

/**
 * Static chrome layer (M-01): panel background, axes, labels, colour bar,
 * caption and the geometry overlay. Transparent outside its marks — it is
 * meant to sit OVER the pixel canvas. Redrawn on resize/parameter/theme
 * changes only, never per frame.
 */
export function drawMapChrome(canvas: HTMLCanvasElement, src: MapSource, opts: MapOpts = {}): void {
  const s = fit(canvas);
  if (!s) return;
  const g = mapGeom(s.w, s.h, src, s.ctx, opts.compactBar ?? false);
  drawChromeInternal(s.ctx, g, src, opts);
}

/** Animated pixel layer (M-01): field pixels (+ quiver, probe) for one phase. */
export function drawMapPixels(canvas: HTMLCanvasElement, src: MapSource, phase: number, opts: MapOpts = {}): void {
  const s = fit(canvas);
  if (!s) return;
  const g = mapGeom(s.w, s.h, src, s.ctx, opts.compactBar ?? false);
  drawPixelsInternal(s.ctx, g, src, phase, opts);
}

/** Single-canvas composite (kept for callers that do not layer). */
export function drawMap(canvas: HTMLCanvasElement, src: MapSource, phase: number, opts: MapOpts = {}): void {
  const s = fit(canvas);
  if (!s) return;
  const g = mapGeom(s.w, s.h, src, s.ctx, opts.compactBar ?? false);
  drawPixelsInternal(s.ctx, g, src, phase, opts);
  drawChromeInternal(s.ctx, g, src, opts);
}
