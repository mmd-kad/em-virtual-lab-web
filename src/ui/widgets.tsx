/**
 * Small form controls shared by the panels. Every numeric input keeps its own
 * text state so the user can type "1e-3" or "-" without the store rejecting a
 * half-finished value, and commits on Enter or blur.
 */
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import { editsReset, revision } from '../state/store';
import { S } from '../i18n/en';
import { Rich } from './Rich';
import { plainText } from '../render/rich';

/** String labels are Rich-markup carriers: typeset them; JSX passes through. */
const richOr = (v: ComponentChildren): ComponentChildren =>
  typeof v === 'string' ? <Rich text={v} /> : v;

export function Card(props: { title?: string; children: ComponentChildren; class?: string }): JSX.Element {
  return (
    <section class={`card ${props.class ?? ''}`}>
      {props.title ? <h2 class="card-title">{richOr(props.title)}</h2> : null}
      <div class="card-body">{props.children}</div>
    </section>
  );
}

export function Field(props: { label: ComponentChildren; children: ComponentChildren; hint?: string; class?: string }): JSX.Element {
  return (
    <label class={`field ${props.class ?? ''}`}>
      <span class="field-label">{richOr(props.label)}</span>
      {props.children}
      {props.hint ? <span class="field-hint"><Rich text={props.hint} /></span> : null}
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
      aria-label={props.ariaLabel !== undefined ? plainText(props.ariaLabel) : undefined}
      onChange={(e) => props.onChange((e.currentTarget as HTMLSelectElement).value as T)}
    >
      {props.options.map((o) => (
        <option key={o.value} value={o.value}>
          {plainText(o.label)}
        </option>
      ))}
    </select>
  );
}

// Six significant digits everywhere: a computed shortcut such as the critical
// angle (41.810315°) then reads the same in the box and on the slider (m8),
// and no panel shows a number the strip rounds differently.
const fmtText = (v: number): string => {
  if (Number.isNaN(v)) return '';
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e5 || a < 1e-3) return v.toExponential(4).replace(/\.?0+e/, 'e').replace('e+', 'e');
  return String(Number(v.toPrecision(6)));
};

export function NumField(props: {
  label?: string;
  value: number;
  onCommit: (v: number) => void;
  /** Linear step for the steppers and arrow keys; default derived from the value. */
  step?: number;
  /** 'log': steppers multiply/divide by 1.25 (ε, μ, σ, f). */
  stepMode?: 'linear' | 'log';
  /** Display-unit value a log stepper lands on when stepping up from 0 (σ). */
  logBase?: number;
  min?: number;
  max?: number;
  suffix?: string;
  disabled?: boolean;
  width?: string;
}): JSX.Element {
  const ref = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [text, setText] = useState(fmtText(props.value));
  const [error, setError] = useState<string | null>(null);

  // The user's text is kept while editing AND while it is flagged invalid:
  // nothing silently reverts to the stored value (C-04). External store
  // changes re-sync only a clean, blurred field — a rejected edit survives
  // until the user corrects it.
  //
  // The one exception is a whole-state command (Reset, a preset, a material,
  // Swap): those bump editsReset, and a field still showing rejected text drops
  // it then — otherwise "Reset to defaults" left "abc" flagged in the box (m2).
  const epoch = editsReset.value;
  const seenEpoch = useRef(epoch);
  useEffect(() => {
    const forced = epoch !== seenEpoch.current;
    seenEpoch.current = epoch;
    if (!forced) {
      if (error !== null) return;
      if (document.activeElement === ref.current) return;
    }
    setError(null);
    const v = fmtText(props.value);
    setText(v);
    if (ref.current) ref.current.value = v;
  }, [props.value, revision.value, error, epoch]);

  const parse = (raw: string): number => {
    const s = raw.trim();
    // decimal comma on some layouts; "1e7" stays accepted via Number()
    return Number(s.includes(',') && !s.includes('.') ? s.replace(',', '.') : s);
  };

  const rangeText =
    props.min !== undefined && props.max !== undefined
      ? fmtText(props.min) + ' – ' + fmtText(props.max) + (props.suffix ? ' ' + props.suffix : '')
      : props.min !== undefined
        ? '≥ ' + fmtText(props.min) + (props.suffix ? ' ' + props.suffix : '')
        : props.max !== undefined
          ? '≤ ' + fmtText(props.max) + (props.suffix ? ' ' + props.suffix : '')
          : null;

  const validate = (v: number): string | null => {
    if (!Number.isFinite(v)) return S.fields.invalid + (rangeText ? ' (' + rangeText + ')' : '');
    if (props.min !== undefined && v < props.min) return S.fields.invalid + (rangeText ? ' (' + rangeText + ')' : '');
    if (props.max !== undefined && v > props.max) return S.fields.invalid + (rangeText ? ' (' + rangeText + ')' : '');
    return null;
  };

  const hintText = error ?? rangeText;

  const commit = (): void => {
    const v = parse(text);
    const err = validate(v);
    if (err) {
      setError(err); // keep the typed text; the store is untouched
      return;
    }
    setError(null);
    props.onCommit(v);
    setText(fmtText(v));
  };

  const currentBase = (): number => {
    const parsed = parse(text);
    return Number.isFinite(parsed) && validate(parsed) === null ? parsed : props.value;
  };

  const stepBy = (dir: 1 | -1): void => {
    const base = currentBase();
    let next: number;
    if (props.stepMode === 'log') {
      const factor = 1.25;
      const fromZero = props.logBase ?? 1;
      if (dir > 0) next = base <= 0 ? fromZero : base * factor;
      else next = base <= fromZero ? (props.min ?? 0) : base / factor;
    } else {
      const step = props.step ?? Math.max(Math.abs(base) * 0.05, 1e-6);
      next = base + dir * step;
    }
    if (props.min !== undefined) next = Math.max(next, props.min);
    if (props.max !== undefined) next = Math.min(next, props.max);
    if (!Number.isFinite(next)) return;
    setError(null);
    props.onCommit(next);
    setText(fmtText(next));
  };

  const baseNow = currentBase();
  const minusDisabled = props.min !== undefined && baseNow <= props.min;
  const plusDisabled = props.max !== undefined && baseNow >= props.max;

  return (
    <span class="numfield" style={props.width ? { flexBasis: props.width } : undefined}>
      {props.label ? <span class="field-label"><Rich text={props.label} /></span> : null}
      <span class="numfield-row">
        <button
          type="button"
          class="stepper"
          aria-label={S.fields.decrease}
          tabIndex={-1}
          disabled={props.disabled || minusDisabled}
          onClick={() => stepBy(-1)}
        >
          −
        </button>
        <input
          ref={ref}
          class="input mono"
          type="text"
          inputMode="decimal"
          value={text}
          disabled={props.disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={hintText ? hintId : undefined}
          onInput={(e) => {
            const raw = (e.currentTarget as HTMLInputElement).value;
            setText(raw);
            if (error !== null && validate(parse(raw)) === null) setError(null);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            const key = (e as KeyboardEvent).key;
            if (key === 'Enter') {
              commit();
              (e.currentTarget as HTMLInputElement).blur();
            } else if (key === 'ArrowUp' || key === 'ArrowDown') {
              e.preventDefault();
              stepBy(key === 'ArrowUp' ? 1 : -1);
            }
          }}
        />
        {props.suffix ? <span class="suffix">{plainText(props.suffix)}</span> : null}
        <button
          type="button"
          class="stepper"
          aria-label={S.fields.increase}
          tabIndex={-1}
          disabled={props.disabled || plusDisabled}
          onClick={() => stepBy(1)}
        >
          +
        </button>
      </span>
      {hintText ? (
        <span class={`field-hint${error ? ' is-error' : ''}`} id={hintId}>
          {hintText}
        </span>
      ) : null}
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
  testId?: string;
  /** Manual mode: the DOM owns the value (the animation clock writes it), so the
   *  vnode never carries `value` and a re-render cannot clobber the position. */
  manual?: boolean;
}): JSX.Element {
  const local = useRef<HTMLInputElement>(null);
  const inputEl = props.inputRef ?? local;
  return (
    <div class="slider-row">
      {props.label ? <span class="field-label">{richOr(props.label)}</span> : null}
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
        aria-label={props.ariaLabel !== undefined ? plainText(props.ariaLabel) : undefined}
        aria-valuetext={props.format ? plainText(props.format(props.value)) : undefined}
        data-testid={props.testId}
        style={{ '--p': `${(((props.manual ? props.value : props.value) - props.min) / (props.max - props.min)) * 100}%` } as Record<string, string>}
        onInput={(e) => {
          const v = Number((e.currentTarget as HTMLInputElement).value);
          props.onInput(v);
          // In manual mode the read-out is DOM-owned as well: keep it in step with
          // the thumb while dragging (no re-render involved).
          if (props.manual) {
            (e.currentTarget as HTMLInputElement).style.setProperty('--p', `${((v - props.min) / (props.max - props.min)) * 100}%`);
            if (props.valueRef?.current) props.valueRef.current.textContent = props.format ? props.format(v) : String(v);
          }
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
      <span>{richOr(props.label)}</span>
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
  ariaDescribedBy?: string;
}): JSX.Element {
  return (
    <button
      type="button"
      class={`btn ${props.kind ?? ''} ${props.active ? 'is-active' : ''}`}
      title={props.title !== undefined ? plainText(props.title) : undefined}
      aria-label={props.ariaLabel !== undefined ? plainText(props.ariaLabel) : undefined}
      aria-describedby={props.ariaDescribedBy}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {richOr(props.label)}
    </button>
  );
}

export function Stat(props: { label: ComponentChildren; value: ComponentChildren; hint?: string }): JSX.Element {
  return (
    <div class="stat">
      <span class="stat-label">{typeof props.label === 'string' ? <Rich text={props.label} /> : props.label}</span>
      <span class="stat-value mono">{props.value}</span>
      {props.hint ? <span class="stat-hint"><Rich text={props.hint} /></span> : null}
    </div>
  );
}
