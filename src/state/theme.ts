/**
 * Theme choice: dark / light / system (plan §5.2.1). Three UI-only keys are
 * sanctioned (`emlab.theme`, `emlab.lastTab`, `emlab.hasVisited`; b6 asserts
 * nothing else is written). Physics parameters are never persisted.
 *
 * The effective theme is mirrored onto <html data-theme> (CSS palettes) and onto
 * the canvas palette (src/render/theme.ts), so the DOM and the canvases never
 * disagree. index.html applies the stored choice before the first paint.
 */
import { signal } from '@preact/signals';
import { setCanvasTheme, type CanvasTheme } from '../render/theme';
import { requestRedraw } from './store';

export type ThemeChoice = 'system' | 'dark' | 'light';

const KEY = 'emlab.theme';

function systemTheme(): CanvasTheme {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function storedChoice(): ThemeChoice {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === 'dark' || v === 'light' ? v : 'system';
  } catch {
    return 'system';
  }
}

export const themeChoice = signal<ThemeChoice>(storedChoice());

export function effectiveTheme(): CanvasTheme {
  const c = themeChoice.value;
  return c === 'system' ? systemTheme() : c;
}

/** Mobile browser chrome follows the effective theme (both theme-color metas). */
function syncThemeColor(): void {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0f1420';
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    m.setAttribute('content', bg);
  });
}

export function applyTheme(): void {
  const eff = effectiveTheme();
  document.documentElement.setAttribute('data-theme', eff);
  setCanvasTheme(eff);
  syncThemeColor();
  requestRedraw();
}

export function setThemeChoice(choice: ThemeChoice): void {
  themeChoice.value = choice;
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    /* private mode: the choice simply does not persist */
  }
  applyTheme();
}

/** Follow the OS while the choice is "system". */
export function watchSystemTheme(): () => void {
  const mq = window.matchMedia('(prefers-color-scheme: light)');
  const onChange = (): void => {
    if (themeChoice.value === 'system') applyTheme();
  };
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
