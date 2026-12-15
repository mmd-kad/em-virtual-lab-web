/**
 * Preset picker as chips: short name + one-line tag, the active one highlighted,
 * and "Custom" once a parameter is edited by hand (Phase 1 §4.4). A horizontally
 * scrolling row on a phone, a two-column grid in the desktop sidebar.
 */
import type { JSX } from 'preact';
import { PRESETS } from '../core/presets';
import { S } from '../i18n/en';
import { applyPreset, presetId } from '../state/store';
import { Rich } from './Rich';
import { plainText } from '../render/rich';

export function PresetChips(): JSX.Element {
  const active = presetId.value;
  return (
    <div class="chips" tabIndex={0} role="region" aria-label={S.groups.presets}>
      <button
        type="button"
        class={`chip ${active === null ? 'is-active' : ''}`}
        onClick={() => {
          /* "Custom" is a state, not an action: it only clears the highlight. */
          presetId.value = null;
        }}
        aria-current={active === null}
      >
        <b>{S.transport.custom}</b>
        <span class="chip-tag">{S.transport.customTag}</span>
      </button>
      {PRESETS.map((p) => {
        const chip = S.presetChips[p.id];
        return (
          <button
            key={p.id}
            type="button"
            class={`chip ${active === p.id ? 'is-active' : ''}`}
            aria-current={active === p.id}
            title={plainText(S.presets[p.id] ?? p.id)}
            onClick={() => applyPreset(p.id)}
          >
            <b>{chip?.name ?? p.id}</b>
            <span class="chip-tag">
              <Rich text={chip?.tag ?? ''} />
            </span>
            <span class="chip-lesson">
              <Rich text={chip?.lesson ?? ''} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
