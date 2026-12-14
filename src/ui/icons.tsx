/**
 * Inline SVG icons (plan §5.2.7) — no icon library, each sized by the text
 * around it through the .icon class. Solid shapes use fill; the rest stroke.
 */
import type { JSX } from 'preact';

const box = { viewBox: '0 0 24 24', 'aria-hidden': 'true' } as const;

export function IconPlay(): JSX.Element {
  return (
    <svg class="icon solid" {...box}>
      <path d="M8 5.5v13l11-6.5z" />
    </svg>
  );
}

export function IconPause(): JSX.Element {
  return (
    <svg class="icon solid" {...box}>
      <rect x="7" y="5.5" width="3.6" height="13" rx="1" />
      <rect x="13.4" y="5.5" width="3.6" height="13" rx="1" />
    </svg>
  );
}

export function IconReset(): JSX.Element {
  return (
    <svg class="icon" {...box}>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20 4v4h-4" />
    </svg>
  );
}

export function IconSwap(): JSX.Element {
  return (
    <svg class="icon" {...box}>
      <path d="M4 9h13l-3-3" />
      <path d="M20 15H7l3 3" />
    </svg>
  );
}

export function IconFullscreen(): JSX.Element {
  return (
    <svg class="icon" {...box}>
      <path d="M4 9V4h5" />
      <path d="M20 15v5h-5" />
      <path d="M15 4h5v5" />
      <path d="M9 20H4v-5" />
    </svg>
  );
}

export function IconExitFullscreen(): JSX.Element {
  return (
    <svg class="icon" {...box}>
      <path d="M9 4v5H4" />
      <path d="M15 20v-5h5" />
      <path d="M20 9h-5V4" />
      <path d="M4 15h5v5" />
    </svg>
  );
}

export function IconSun(): JSX.Element {
  return (
    <svg class="icon" {...box}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
    </svg>
  );
}

export function IconMoon(): JSX.Element {
  return (
    <svg class="icon" {...box}>
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />
    </svg>
  );
}

export function IconSystem(): JSX.Element {
  return (
    <svg class="icon" {...box}>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16.5V20" />
    </svg>
  );
}

export function IconHelp(): JSX.Element {
  return (
    <svg class="icon" {...box}>
      <circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M9.7 9.3c.3-1.3 1.2-2.1 2.3-2.1 1.4 0 2.4.9 2.4 2.1 0 1.7-2.2 1.9-2.2 3.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="12.2" cy="16.9" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function IconInstall(): JSX.Element {
  return (
    <svg class="icon" {...box}>
      <path d="M12 3v10m0 0l-4-4m4 4l4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 16v3.2c0 .9.7 1.8 1.8 1.8h12.4c1.1 0 1.8-.9 1.8-1.8V16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
