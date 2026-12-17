/**
 * Dark / light / system toggle in the header (plan §5.2.1). Only UI state is
 * stored (this theme choice, the last tab, the first-visit flag); physics
 * parameters are never persisted.
 */
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import { setThemeChoice, themeChoice, type ThemeChoice } from '../state/theme';
import { IconMoon, IconSun, IconSystem } from './icons';

const OPTIONS: Array<{ id: ThemeChoice; label: string; icon: () => JSX.Element }> = [
  { id: 'light', label: S.theme.light, icon: IconSun },
  { id: 'system', label: S.theme.system, icon: IconSystem },
  { id: 'dark', label: S.theme.dark, icon: IconMoon },
];

export function ThemeToggle(): JSX.Element {
  const choice = themeChoice.value;
  return (
    <div class="theme-toggle" role="group" aria-label={S.theme.label} data-testid="theme-toggle">
      {OPTIONS.map((o) => {
        const Icon = o.icon;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={choice === o.id}
            aria-label={o.label}
            title={o.label}
            onClick={() => setThemeChoice(o.id)}
          >
            <Icon />
          </button>
        );
      })}
    </div>
  );
}
