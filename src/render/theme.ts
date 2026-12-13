/**
 * Canvas-side half of the theme. The CSS custom properties in app.css carry the
 * same values for DOM elements; canvas cannot read CSS variables cheaply per
 * frame, so the palette is duplicated here in one place.
 */
export const T = {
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
} as const;

export const FONT_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
/** Phase 2 (§5.1) swaps every canvas label to this self-hosted serif. */
export const FONT_SERIF_STACK = "'STIX Two Text', 'Times New Roman', 'Liberation Serif', Times, serif";
export const FONT = `12px ${FONT_FAMILY}`;
export const FONT_SMALL = `11px ${FONT_FAMILY}`;