/**
 * Small form controls shared by the panels. Every numeric input keeps its own
 * text state so the user can type "1e-3" or "-" without the store rejecting a
 * half-finished value, and commits on Enter or blur.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import { revision } from '../state/store';

export function Card(props: { title?: string; children: ComponentChildren; class?: string }): JSX.Element {
  return (
    <section class={`card ${props.class ?? ''}`}>
      {props.title ? <h2 class="card-title">{props.title}</h2> : null}
      <div class="card-body">{props.children}</div>
    </section>
  );
}

export function Field(props: { label: ComponentChildren; children: ComponentChildren; hint?: string; class?: string }): JSX.Element {
  return (
    <label class={`field ${props.class ?? ''}`}>
      <span class="field-label">{props.label}</span>
      {props.children}
      {props.hint ? <span class="field-hint">{props.hint}</span> : null}
    </label>
  );
}

export function Select<T extends string>(props: {
  label?: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
  ariaLabel?: string;
}): JSX.Element {
  return (
    <select
      class="input"
      value={props.value}
      aria-label={props.ariaLabel}
      onChange={(e) => props.onChange((e.currentTarget as HTMLSelectElement).value as T)}
    >
      {props.options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

const fmtText = (v: number): string => {
  if (Number.isNaN(v)) return '';
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e5 || a < 1e-3) return v.toExponential(6).replace(/\.?0+e/, 'e').replace('e+', 'e');
  return String(Number(v.toPrecision(8)));
};

export function NumField(props: {
  label?: string;
  value: number;
  onCommit: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  disabled?: boolean;
  width?: string;
}): JSX.Element {
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(fmtText(props.value));
  // Re-sync from the store when the value changes OR when a write was rejected
  // (the field would otherwise keep showing the invalid text the user typed).
  // The DOM value is written directly as well: Preact skips a controlled input
  // whose value prop did not change, so a rejected edit would survive otherwise.
  useEffect(() => {
    const v = fmtText(props.value);
    if (document.activeElement === ref.current) return;
    setText(v);
    if (ref.current) ref.current.value = v;
  }, [props.value, revision.value]);
  const commit = (): void => {
    const v = Number(text.trim());
    if (!Number.isFinite(v)) {
      setText(fmtText(props.value));
      return;
    }
    props.onCommit(v);
  };
  return (
    <span class="numfield" style={props.width ? { flexBasis: props.width } : undefined}>
      {props.label ? <span class="field-label">{props.label}</span> : null}
      <input
        ref={ref}
        class="input mono"
        type="text"
        inputMode="decimal"
        value={text}
        disabled={props.disabled}
        onInput={(e) => setText((e.currentTarget as HTMLInputElement).value)}
        onBlur={commit}
        onKeyDown={(e) => {
          const key = (e as KeyboardEvent).key;
          if (key === 'Enter') {
            commit();
            (e.currentTarget as HTMLInputElement).blur();
          }
          if (key === 'ArrowUp' || key === 'ArrowDown') {
            const step = props.step ?? Math.max(Math.abs(props.value) * 0.01, 1e-6);
            const next = props.value + (key === 'ArrowUp' ? step : -step);
            if (props.min !== undefined && next < props.min) return;
            if (props.max !== undefined && next > props.max) return;
            e.preventDefault();
            props.onCommit(next);
          }
        }}
      />
      {props.suffix ? <span class="suffix">{props.suffix}</span> : null}
    </span>
  );
}

export function Slider(props: {
  label?: ComponentChildren;
  min: number;
  max: number;
  step: number;
  value: number;
  onInput: (v: number) => void;
  format?: (v: number) => string;
  /** The animation loop writes straight into these while playing (Phase 0, item 9):
   *  the phase slider and its read-out follow φ without a re-render. */
  inputRef?: { current: HTMLInputElement | null };
  valueRef?: { current: HTMLSpanElement | null };
  ariaLabel?: string;
  /** Manual mode: the DOM owns the value (the animation clock writes it), so the
   *  vnode never carries `value` and a re-render cannot clobber the position. */
  manual?: boolean;
}): JSX.Element {
  const local = useRef<HTMLInputElement>(null);
  const inputEl = props.inputRef ?? local;
  return (
    <div class="slider-row">
      {props.label ? <span class="field-label">{props.label}</span> : null}
      <input
        ref={(el) => {
          inputEl.current = el;
        }}
        class="slider"
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        {...(props.manual ? {} : { value: props.value })}
        aria-label={props.ariaLabel}
        onInput={(e) => {
          const v = Number((e.currentTarget as HTMLInputElement).value);
          props.onInput(v);
          // In manual mode the read-out is DOM-owned as well: keep it in step with
          // the thumb while dragging (no re-render involved).
          if (props.manual && props.valueRef?.current) props.valueRef.current.textContent = props.format ? props.format(v) : String(v);
        }}
      />
      <span
        ref={(el) => {
          if (props.valueRef) props.valueRef.current = el;
        }}
        class="slider-value mono"
      >
        {props.format ? props.format(props.value) : String(props.value)}
      </span>
    </div>
  );
}

export function Toggle(props: { label: ComponentChildren; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }): JSX.Element {
  return (
    <label class={`toggle ${props.disabled ? 'is-disabled' : ''}`}>
      <input
        type="checkbox"
        checked={props.checked}
        disabled={props.disabled}
        onChange={(e) => props.onChange((e.currentTarget as HTMLInputElement).checked)}
      />
      <span>{props.label}</span>
    </label>
  );
}

export function Button(props: {
  label: ComponentChildren;
  onClick: () => void;
  kind?: 'primary' | 'ghost' | 'warn';
  title?: string;
  disabled?: boolean;
  active?: boolean;
  ariaLabel?: string;
}): JSX.Element {
  return (
    <button
      type="button"
      class={`btn ${props.kind ?? ''} ${props.active ? 'is-active' : ''}`}
      title={props.title}
      aria-label={props.ariaLabel}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.label}
    </button>
  );
}

export function Stat(props: { label: ComponentChildren; value: ComponentChildren; hint?: string }): JSX.Element {
  return (
    <div class="stat">
      <span class="stat-label">{props.label}</span>
      <span class="stat-value mono">{props.value}</span>
      {props.hint ? <span class="stat-hint">{props.hint}</span> : null}
    </div>
  );
}
