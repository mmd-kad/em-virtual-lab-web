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
  bg: '#051e1f',
  panel: '#0a2e30',
  panelAlt: '#106061',
  text: '#e9f5f3',
  muted: '#bdd8d2',
  grid: '#123c3f',
  axis: '#2e6b6e',
  border: '#173f42',
  accent: '#5b9bd5',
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
  plate: 'rgba(4, 26, 28, 0.82)',
};

const LIGHT: Palette = {
  bg: '#f6f1e5',
  panel: '#fffdf6',
  panelAlt: '#efe7d6',
  text: '#22312c',
  muted: '#55665c',
  grid: '#e3dac6',
  axis: '#a99e86',
  border: '#ddd3bd',
  accent: '#0c6b5e',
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
  plate: 'rgba(255, 253, 246, 0.88)',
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
