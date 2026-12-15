/**
 * Help sheet (U2g, B2): persistent "?" in the app bar, openable from any tab.
 * Two sections — what the simulation is, and features & shortcuts. Closes on
 * the close button, Escape, or a click on the scrim outside the sheet.
 */
import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import { S } from '../i18n/en';

export function HelpSheet(props: { onClose: () => void }): JSX.Element {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  return (
    <div
      class="help-scrim"
      data-testid="help-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div class="help-sheet" role="dialog" aria-modal="true" aria-labelledby="help-title" data-testid="help-sheet" tabIndex={0}>
        <div class="help-head">
          <h2 id="help-title">{S.help.title}</h2>
          <button
            ref={closeRef}
            type="button"
            class="iconbtn"
            aria-label={S.help.close}
            data-testid="help-close"
            onClick={props.onClose}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <h3>{S.help.whatTitle}</h3>
        <p>{S.help.what}</p>
        <h3>{S.help.featuresTitle}</h3>
        <ul>
          {S.help.features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p class="help-source">
          <a href="https://github.com/mmd-kad/em-virtual-lab-web" target="_blank" rel="noopener noreferrer">
            {S.help.source}
          </a>
        </p>
      </div>
    </div>
  );
}
