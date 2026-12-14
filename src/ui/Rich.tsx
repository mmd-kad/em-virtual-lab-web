/**
 * Rich text for the DOM: renders the `_{x}` / `^{x}` markup used in the i18n
 * dictionary as real <sub>/<sup> elements (Phase 0, item 7), so no label ever
 * shows a literal underscore (`E_y`, `θ_i`, `ε_r`).
 *
 * The same markup is understood by the canvas renderer (src/render/rich.ts), so
 * a string in en.ts can be used in both places unchanged. Use stripRich() for
 * contexts that take plain text only (title attributes, exports).
 */
import type { JSX } from 'preact';
import { parseRich } from '../render/rich';

export function Rich(props: { text: string; class?: string }): JSX.Element {
  const parts = parseRich(props.text);
  if (parts.length === 1 && !parts[0]!.sub && !parts[0]!.sup && !parts[0]!.italic) {
    return <span class={props.class}>{parts[0]!.text}</span>;
  }
  return (
    <span class={props.class}>
      {parts.map((p, i) =>
        p.sub ? (
          <sub key={i}>{p.text}</sub>
        ) : p.sup ? (
          <sup key={i}>{p.text}</sup>
        ) : p.italic ? (
          <em class="var" key={i}>
            {p.text}
          </em>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </span>
  );
}

/** Markup -> plain text (for title attributes, aria-labels, clipboard text). */
export function stripRich(s: string): string {
  return parseRich(s)
    .map((p) => p.text)
    .join('');
}
