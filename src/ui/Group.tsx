/**
 * A titled control group. On desktop it is a small card ("Source", "Incidence",
 * "Presets"); on a phone the same content is a collapsible section so only the
 * first one is open and the simulation stays above the fold (Phase 1 §4.1).
 */
import { useState } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';

export function Group(props: {
  title: string;
  children: ComponentChildren;
  /** Accordion mode (phone): start open. */
  defaultOpen?: boolean;
  collapsible: boolean;
}): JSX.Element {
  const [open, setOpen] = useState(!!props.defaultOpen);
  if (!props.collapsible) {
    return (
      <section class="group">
        <h3 class="group-title">{props.title}</h3>
        <div class="group-body">{props.children}</div>
      </section>
    );
  }
  return (
    <details class="group group-collapsible" open={open}>
      <summary
        class="group-title"
        onClick={(e) => {
          e.preventDefault();
          setOpen(!open);
        }}
      >
        <span>{props.title}</span>
        <span class="chev" aria-hidden="true">
          {open ? '\u2212' : '+'}
        </span>
      </summary>
      <div class="group-body">{props.children}</div>
    </details>
  );
}
