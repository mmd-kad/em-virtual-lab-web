/**
 * Canvas-side half of the theme. The CSS custom properties in the stylesheets
 * carry the same values for DOM elements; canvas cannot read CSS variables
 * cheaply per frame, so the palette lives here and is swapped once per theme
 * change (plan §5.2.2) — never per frame.
 */
export interface Palette {
  bg: string;
  panel: string;
  panelAlt: string;
  text: string;
  muted: string;
  grid: string;
  axis: string;
  border: string;
  accent: string;
  te: string;
  tm: string;
  e: string;
  h: string;
  warn: string;
  node: string;
  antinode: string;
  thetaB: string;
  thetaC: string;
  /** Interface line drawn across a field map. */
  overlay: string;
  /** Secondary marks (quiver arrows, minor guides). */
  overlaySoft: string;
  /** Translucent plate behind labels drawn over a field map (pills, legend). */
  plate: string;
}

const DARK: Palette = {
  bg: '#0f1420',
  panel: '#161d2c',
  panelAlt: '#1b2334',
  text: '#dde3f0',
  muted: '#8b98b5',
  grid: '#242e46',
  axis: '#3a4665',
  border: '#2a3450',
  accent: '#67e8a5',
  te: '#4ea1ff',
  tm: '#ff9d4e',
  e: '#4ea1ff',
  h: '#ffd166',
  warn: '#ff6b6b',
  node: '#67e8a5',
  antinode: '#ff9d4e',
  thetaB: '#a78bfa',
  thetaC: '#f472b6',
  overlay: 'rgba(255, 255, 255, 0.95)',
  overlaySoft: 'rgba(255, 255, 255, 0.75)',
  plate: 'rgba(10, 14, 22, 0.78)',
};

const LIGHT: Palette = {
  bg: '#f5f7fa',
  panel: '#ffffff',
  panelAlt: '#eef2f8',
  text: '#16202e',
  muted: '#4d5b75',
  grid: '#dbe3ef',
  axis: '#9aa8bf',
  border: '#d3dced',
  accent: '#0b6b49',
  te: '#1f6fd0',
  tm: '#c2660a',
  e: '#1f6fd0',
  h: '#a06a00',
  warn: '#b3261e',
  node: '#0b6b49',
  antinode: '#c2660a',
  thetaB: '#6d4bd0',
  thetaC: '#c02a6e',
  overlay: 'rgba(20, 26, 38, 0.85)',
  overlaySoft: 'rgba(20, 26, 38, 0.6)',
  plate: 'rgba(255, 255, 255, 0.86)',
};

/** Live palette — mutate, do not reassign, so every importer sees the change. */
export const T: Palette = { ...DARK };

export type CanvasTheme = 'dark' | 'light';

let current: CanvasTheme = 'dark';

export function setCanvasTheme(theme: CanvasTheme): void {
  if (theme === current) return;
  current = theme;
  Object.assign(T, theme === 'light' ? LIGHT : DARK);
}

export function canvasTheme(): CanvasTheme {
  return current;
}

export const FONT_FAMILY = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
/** Serif role of the type scale — the canvas draws its labels with it (§5.1). */
export const FONT_SERIF_STACK = "'Source Serif 4', 'STIX Two Text', 'Times New Roman', 'Liberation Serif', Times, serif";
/* Canvas text uses the serif role (§5.1): ticks and labels are numbers and symbols. */
export const FONT = `12px ${FONT_SERIF_STACK}`;
export const FONT_SMALL = `11px ${FONT_SERIF_STACK}`;
export const SERIF = `12px ${FONT_SERIF_STACK}`;
