/**
 * Canvas helpers: device-pixel-ratio aware sizing plus a small line-plot
 * renderer (axes, nice ticks, grid, several series, vertical markers, legend).
 * Everything is drawn in CSS pixels after ctx.scale(dpr, dpr), so the layout
 * numbers below are readable and independent of the display's scaling.
 */
import { FONT_SMALL, T } from './theme';
import { drawRich, richTextWidth } from './rich';

export interface Sized {
  ctx: CanvasRenderingContext2D;
  /** CSS pixels. */
  w: number;
  h: number;
  dpr: number;
}

/** Resize the backing store to the element box and return a scaled context. */
export function fit(canvas: HTMLCanvasElement): Sized | null {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = Math.max(1, Math.round(canvas.clientWidth));
  const h = Math.max(1, Math.round(canvas.clientHeight));
  const bw = Math.round(w * dpr);
  const bh = Math.round(h * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h, dpr };
}

export interface Series {
  x: number[];
  y: number[];
  color: string;
  label?: string;
  width?: number;
  dash?: number[];
}

export interface Marker {
  x: number;
  y: number;
  color: string;
  shape?: 'circle' | 'triangle' | 'square' | 'ring';
  size?: number;
  /** Short Rich-markup label drawn above the marker (node/antinode). */
  label?: string;
}

/** Plot area in CSS pixels, returned by drawPlot for crosshair/drag mapping. */
export interface PlotArea {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  l: number;
  t: number;
  pw: number;
  ph: number;
  w: number;
  h: number;
}

export interface VLine {
  x: number;
  color: string;
  label?: string;
  dash?: number[];
}

export interface PlotOpts {
  series: Series[];
  title?: string;
  xlabel?: string;
  ylabel?: string;
  xlim?: [number, number];
  ylim?: [number, number];
  vlines?: VLine[];
  markers?: Marker[];
  markerLines?: Array<{ x: number; color: string; dash?: number[] }>;
  legend?: boolean;
  /** Draw a dashed line at y = 0. */
  zeroLine?: boolean;
  /** Crosshair at this data-x (M-05): vertical line + a dot on every series. */
  crosshairX?: number;
}

/** 1-2-5 style ticks over [lo, hi]. */
export function niceTicks(lo: number, hi: number, target = 5): number[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo === hi) return [lo];
  const span = hi - lo;
  const raw = span / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const stepMul = norm >= 5 ? 5 : norm >= 2 ? 2 : 1;
  const step = stepMul * mag;
  const start = Math.ceil(lo / step) * step;
  const out: number[] = [];
  for (let v = start; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}

function trimNum(v: number): string {
  const a = Math.abs(v);
  if (a === 0) return '0';
  if (a >= 1e4 || a < 1e-3) return v.toExponential(0).replace('e+', 'e');
  return String(Number(v.toPrecision(4)));
}

export function drawPlot(canvas: HTMLCanvasElement, o: PlotOpts): PlotArea | null {
  const s = fit(canvas);
  if (!s) return null;
  const { ctx, w, h } = s;
  ctx.fillStyle = T.panel;
  ctx.fillRect(0, 0, w, h);

  const hasLegend = o.legend !== false && o.series.some((x) => x.label);

  // ---- legend box measured first, so the plot area can make room for it (item 3)
  const legendFont = { size: 11, color: T.text, family: undefined };
  const legendItems = o.series.filter((x) => x.label);
  // Legend gets its own strip above the plot area (reviewer polish: the old
  // in-frame plate at top-right covered the curves approaching the corner).
  const legendItemW = (label: string): number => 26 + richTextWidth(ctx, label, legendFont) + 10;
  let legendRows = 1;
  {
    let rowW = 0;
    for (const it of legendItems) {
      const iw = legendItemW(it.label ?? '');
      if (rowW > 0 && 54 + rowW + iw > w - 12) {
        legendRows++;
        rowW = 0;
      }
      rowW += iw;
    }
  }
  const legendH = legendItems.length ? legendRows * 16 + 2 : 0;

  const m = {
    l: 54,
    r: 12,
    t: (o.title ? 22 : 6) + legendH + 4,
    b: o.xlabel ? 36 : 24,
  };
  const pw = Math.max(10, w - m.l - m.r);
  const ph = Math.max(10, h - m.t - m.b);

  // data limits
  let x0 = o.xlim?.[0] ?? Infinity;
  let x1 = o.xlim?.[1] ?? -Infinity;
  let y0 = o.ylim?.[0] ?? Infinity;
  let y1 = o.ylim?.[1] ?? -Infinity;
  if (o.xlim === undefined || o.ylim === undefined) {
    for (const sr of o.series) {
      for (let i = 0; i < sr.x.length; i++) {
        const xv = sr.x[i]!;
        const yv = sr.y[i]!;
        if (!Number.isFinite(xv) || !Number.isFinite(yv)) continue;
        if (o.xlim === undefined) {
          if (xv < x0) x0 = xv;
          if (xv > x1) x1 = xv;
        }
        if (o.ylim === undefined) {
          if (yv < y0) y0 = yv;
          if (yv > y1) y1 = yv;
        }
      }
    }
  }
  if (!Number.isFinite(x0) || !Number.isFinite(x1) || x0 === x1) {
    x0 = 0;
    x1 = 1;
  }
  if (!Number.isFinite(y0) || !Number.isFinite(y1) || y0 === y1) {
    y0 = Math.min(0, y0 - 1);
    y1 = Math.max(1, y1 + 1);
  }
  const ypad = (y1 - y0) * 0.06;
  if (o.ylim === undefined) {
    y0 -= ypad;
    y1 += ypad;
  }

  const sx = (v: number): number => m.l + ((v - x0) / (x1 - x0)) * pw;
  const sy = (v: number): number => m.t + ph - ((v - y0) / (y1 - y0)) * ph;

  // grid + ticks
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const yt = niceTicks(y0, y1, Math.max(3, Math.round(ph / 46)));
  for (const v of yt) {
    const py = sy(v);
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = T.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(m.l, py);
    ctx.lineTo(m.l + pw, py);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = T.muted;
    ctx.fillText(trimNum(v), m.l - 6, py);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const xt = niceTicks(x0, x1, Math.max(3, Math.round(pw / 70)));
  for (const v of xt) {
    const px = sx(v);
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = T.grid;
    ctx.beginPath();
    ctx.moveTo(px, m.t);
    ctx.lineTo(px, m.t + ph);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = T.muted;
    ctx.fillText(trimNum(v), px, m.t + ph + 5);
  }

  // vertical markers (Brewster / critical / current angle)
  for (const vl of o.vlines ?? []) {
    if (!Number.isFinite(vl.x) || vl.x < x0 || vl.x > x1) continue;
    const px = sx(vl.x);
    ctx.save();
    ctx.strokeStyle = vl.color;
    ctx.lineWidth = 1.2;
    ctx.setLineDash(vl.dash ?? [4, 3]);
    ctx.beginPath();
    ctx.moveTo(px, m.t);
    ctx.lineTo(px, m.t + ph);
    ctx.stroke();
    ctx.restore();
    if (vl.label) {
      // clamp so a marker near the right edge keeps its label inside the frame
      const lw = richTextWidth(ctx, vl.label, { size: 11, color: vl.color });
      const lx = px + 3 + lw > m.l + pw ? px - 3 - lw : px + 3;
      drawRich(ctx, vl.label, lx, m.t + 12, { size: 11, color: vl.color, baseline: 'alphabetic' });
    }
  }

  if (o.zeroLine) {
    ctx.save();
    ctx.strokeStyle = T.axis;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(m.l, sy(0));
    ctx.lineTo(m.l + pw, sy(0));
    ctx.stroke();
    ctx.restore();
  }

  // series
  ctx.save();
  ctx.beginPath();
  ctx.rect(m.l, m.t, pw, ph);
  ctx.clip();
  for (const sr of o.series) {
    ctx.strokeStyle = sr.color;
    ctx.lineWidth = sr.width ?? 1.6;
    ctx.setLineDash(sr.dash ?? []);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i < sr.x.length; i++) {
      const xv = sr.x[i]!;
      const yv = sr.y[i]!;
      if (!Number.isFinite(xv) || !Number.isFinite(yv)) {
        pen = false;
        continue;
      }
      const px = sx(xv);
      const py = sy(yv);
      if (!pen) {
        ctx.moveTo(px, py);
        pen = true;
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  for (const mk of o.markers ?? []) {
    const px = sx(mk.x);
    const py = sy(mk.y);
    const r = mk.size ?? 3;
    ctx.fillStyle = mk.color;
    ctx.strokeStyle = T.bg;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (mk.shape === 'ring') {
      ctx.arc(px, py, r, 0, 2 * Math.PI);
      ctx.fillStyle = T.panel;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
      continue;
    } else if (mk.shape === 'triangle') {
      ctx.moveTo(px, py - r - 1);
      ctx.lineTo(px + r + 1, py + r);
      ctx.lineTo(px - r - 1, py + r);
      ctx.closePath();
    } else if (mk.shape === 'square') {
      ctx.rect(px - r, py - r, 2 * r, 2 * r);
    } else {
      ctx.arc(px, py, r, 0, 2 * Math.PI);
    }
    ctx.fill();
    ctx.stroke();
  }
  // crosshair (M-05): vertical line + interpolated dots on each series
  if (o.crosshairX !== undefined && Number.isFinite(o.crosshairX) && o.crosshairX >= x0 && o.crosshairX <= x1) {
    const cx = sx(o.crosshairX);
    ctx.save();
    ctx.strokeStyle = T.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, m.t);
    ctx.lineTo(cx, m.t + ph);
    ctx.stroke();
    for (const sr of o.series) {
      const yv = interpSeries(sr.x, sr.y, o.crosshairX);
      if (!Number.isFinite(yv)) continue;
      ctx.fillStyle = sr.color;
      ctx.beginPath();
      ctx.arc(cx, sy(yv), 3.2, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  // frame
  ctx.strokeStyle = T.axis;
  ctx.lineWidth = 1;
  ctx.strokeRect(m.l, m.t, pw, ph);

  // labels (rich: real subscripts, never `lambda0`)
  if (o.title) {
    drawRich(ctx, o.title, m.l, 6, { size: 12, color: T.text, weight: 600, baseline: 'top' });
  }
  if (o.xlabel) {
    drawRich(ctx, o.xlabel, m.l + pw / 2, h - 4, { size: 11, color: T.muted, align: 'center', baseline: 'alphabetic' });
  }
  if (o.ylabel) {
    ctx.save();
    ctx.translate(13, m.t + ph / 2);
    ctx.rotate(-Math.PI / 2);
    drawRich(ctx, o.ylabel, 0, 0, { size: 11, color: T.muted, align: 'center', baseline: 'middle' });
    ctx.restore();
  }

  // legend: horizontal strip above the plot area, never covering data
  if (hasLegend) {
    let lx = m.l;
    let ly = (o.title ? 22 : 6) + 11;
    for (const sr of legendItems) {
      const iw = legendItemW(sr.label ?? '');
      if (lx > m.l && lx + iw > m.l + pw) {
        lx = m.l;
        ly += 16;
      }
      ctx.strokeStyle = sr.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(lx, ly - 3);
      ctx.lineTo(lx + 14, ly - 3);
      ctx.stroke();
      drawRich(ctx, sr.label ?? '', lx + 18, ly, { size: 11, color: T.text, baseline: 'middle' });
      lx += iw;
    }
  }
  return { x0, x1, y0, y1, l: m.l, t: m.t, pw, ph, w, h };
}

function interpSeries(x: number[], y: number[], at: number): number {
  let prevX = NaN;
  let prevY = NaN;
  for (let i = 0; i < x.length; i++) {
    const xv = x[i]!;
    const yv = y[i]!;
    if (!Number.isFinite(xv)) continue;
    if (xv >= at) {
      if (!Number.isFinite(yv)) return NaN;
      if (!Number.isFinite(prevX) || xv === prevX) return yv;
      return prevY + ((yv - prevY) * (at - prevX)) / (xv - prevX);
    }
    prevX = xv;
    prevY = yv;
  }
  return NaN;
}

/** Export a canvas as a PNG download (M-05). */
export function downloadPng(canvas: HTMLCanvasElement, filename: string): void {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, 'image/png');
}
