/**
 * A titled control group. On desktop it is a small card ("Source", "Incidence",
 * "Presets"); on a phone the same content is a collapsible section so only the
 * first one is open and the simulation stays above the fold (Phase 1 §4.1).
 */
import { useState } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import { Rich } from './Rich';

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
        <h2 class="group-title"><Rich text={props.title} /></h2>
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
        <span><Rich text={props.title} /></span>
        <span class="chev" aria-hidden="true">
          {open ? '\u2212' : '+'}
        </span>
      </summary>
      <div class="group-body">{props.children}</div>
    </details>
  );
}
