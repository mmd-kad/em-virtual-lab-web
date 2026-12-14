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
import { sci } from '../lib/format';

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

export interface MapOpts {
  quiver?: Quiver;
  /** Colour-bar caption, e.g. "E_y [V/m]". Markup is allowed (item 7). */
  caption?: string;
}

/** Rounded rectangle with a plain-rect fallback for older canvas builds. */
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

/** Draw one animation frame. `phase` is in radians. */
export function drawMap(canvas: HTMLCanvasElement, src: MapSource, phase: number, opts: MapOpts = {}): void {
  const s = fit(canvas);
  if (!s) return;
  const { ctx, w, h } = s;
  ctx.fillStyle = T.panel;
  ctx.fillRect(0, 0, w, h);

  // ---- margins measured from the actual colour-bar labels (item 3: no clipping)
  const cbLabels = src.signed ? [sci(src.scale), '0', sci(-src.scale)] : [sci(src.scale), '0'];
  ctx.font = FONT_SMALL;
  const cbw = 10;
  const cbLabelW = Math.max(...cbLabels.map((l) => ctx.measureText(l).width));
  const m = { l: 54, r: Math.ceil(cbw + cbLabelW + 20), t: 26, b: 30 };
  const pw = Math.max(10, w - m.l - m.r);
  const ph = Math.max(10, h - m.t - m.b);

  // ---- pixels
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
  ctx.drawImage(off, 0, 0, src.Nx, src.Nz, m.l, m.t, pw, ph);

  // ---- geometry helpers
  const zSpan = src.zMax - src.zMin;
  const yOf = (z: number): number => m.t + ((z - src.zMin) / zSpan) * ph;
  const xOf = (x: number): number => m.l + ((x - src.xMin) / (src.xMax - src.xMin)) * pw;

  // ---- interface: stronger line plus a "z = 0" tag at the right end (item 4)
  const y0 = yOf(0);
  ctx.save();
  ctx.strokeStyle = T.overlay;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(m.l, y0);
  ctx.lineTo(m.l + pw, y0);
  ctx.stroke();
  ctx.restore();
  ctx.font = FONT_SMALL;
  const zTag = 'z = 0';
  const zTagW = ctx.measureText(zTag).width + 8;
  ctx.fillStyle = T.plate;
  rr(ctx, m.l + pw - zTagW - 4, y0 - 7, zTagW, 14, 3);
  ctx.fill();
  ctx.fillStyle = T.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(zTag, m.l + pw - zTagW, y0 + 1);

  ctx.strokeStyle = T.axis;
  ctx.lineWidth = 1;
  ctx.strokeRect(m.l, m.t, pw, ph);

  // ---- medium labels on a dark pill so they stay readable over red/orange bands
  const pill = (text: string, top: boolean): void => {
    // Rich: the label carries `*z*` markup, which fillText would print literally.
    const size = 11;
    const parts = parseRich(text);
    const tw = richTextWidth(ctx, text, { size, color: T.text });
    const boxW = tw + 10;
    const boxH = 16;
    const bx = m.l + 5;
    const by = top ? m.t + 4 : m.t + ph - boxH - 4;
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
    if (p < m.l - 1 || p > m.l + pw + 1) continue;
    ctx.fillText(`${Number((xv / src.lambda0).toFixed(2))}`, p, m.t + ph + 4);
  }
  ctx.save();
  ctx.translate(11, m.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  drawRich(ctx, '*z* / *\u03bb*_{0}', 0, 0, {
    size: 11, color: T.muted, align: 'center', baseline: 'middle',
  });
  ctx.restore();
  drawRich(ctx, '*x* / *\u03bb*_{0}', m.l + pw / 2, h - 3, {
    size: 11, color: T.muted, align: 'center', baseline: 'alphabetic',
  });

  // ---- colour bar
  const cbx = m.l + pw + 12;
  const cbh = ph * 0.72;
  const cby = m.t + ph * 0.14;
  const grad = ctx.createLinearGradient(0, cby + cbh, 0, cby);
  const stops = src.signed ? DIVERGING : SEQUENTIAL;
  for (let i = 0; i < stops.length; i++) {
    const c = stops[i]!;
    grad.addColorStop(i / (stops.length - 1), `rgb(${c[0]},${c[1]},${c[2]})`);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(cbx, cby, cbw, cbh);
  ctx.strokeStyle = T.axis;
  ctx.strokeRect(cbx, cby, cbw, cbh);
  ctx.fillStyle = T.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(cbLabels[0]!, cbx + cbw + 4, cby);
  ctx.fillText('0', cbx + cbw + 4, cby + cbh / 2);
  ctx.fillText(cbLabels[2] ?? cbLabels[1]!, cbx + cbw + 4, cby + cbh);

  // ---- caption (rich: real subscripts)
  ctx.fillStyle = T.text;
  drawRich(ctx, opts.caption ?? `${src.label} [${src.unit}]`, m.l, 6, {
    size: 13, color: T.text, weight: 600, baseline: 'top',
  });

  // ---- quiver (in-plane E, TM only)
  if (opts.quiver && src.signed) {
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
    const cell = pw / Math.ceil(src.Nx / stride);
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
}
