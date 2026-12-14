/**
 * Results and Theory tab — the numeric report (a port of updateResults) next to
 * the formula panel (a port of updateTheory, rendered with KaTeX instead of
 * MATLAB's restricted LaTeX interpreter).
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { buildReport } from '../../lib/report';
import { THEORY } from '../../lib/theory';
import { S } from '../../i18n/en';
import { single, standing } from '../../state/store';
import { Button, Card } from '../widgets';

export function ResultsTab(): JSX.Element {
  const S0 = single.value;
  const W = standing.value;
  const [copied, setCopied] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  /**
   * A scroll container that cannot be reached with the keyboard is an axe
   * "serious" finding; a container that is always in the Tab order wastes stops
   * (the Phase 0 requirement). So the tabindex follows the actual overflow:
   * 0 while the content is wider than the box, -1 when it fits.
   */
  useEffect(() => {
    const sync = (): void => {
      const nodes = root.current?.querySelectorAll<HTMLElement>('.eq-body, .report') ?? [];
      nodes.forEach((el) => {
        const overflows = el.scrollWidth > el.clientWidth + 1;
        el.tabIndex = overflows ? 0 : -1;
        el.classList.toggle('is-scrollable', overflows);
      });
    };
    sync();
    const ro = new ResizeObserver(sync);
    if (root.current) ro.observe(root.current);
    window.addEventListener('resize', sync);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', sync);
    };
  });

  const lines = useMemo(() => (S0 ? buildReport(S0, W) : []), [S0, W]);

  const html = useMemo(
    () =>
      THEORY.map((eq) => ({
        note: eq.note ?? '',
        html: katex.renderToString(eq.tex, { displayMode: true, throwOnError: false, strict: 'ignore' }),
      })),
    [],
  );

  if (!S0) {
    return (
      <div class="tab-body">
        <p class="note">{S.status.invalid}</p>
      </div>
    );
  }

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div class="tab-body results-tab" ref={root}>
      <Card
        title={S.results.reportTitle}
        class="report-card"
      >
        <div class="report-actions">
          <Button label={copied ? S.results.copied : S.results.copy} kind="ghost" onClick={() => void copy()} />
        </div>
        <pre class="report mono">
          {lines.join('\n')}
        </pre>
      </Card>

      <Card title={S.results.theoryTitle} class="theory-card">
        <div class="theory">
          {html.map((eq, i) => (
            <div class="eq" key={i}>
              <span class="eq-note">{eq.note}</span>
              <div class="eq-body" dangerouslySetInnerHTML={{ __html: eq.html }} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}