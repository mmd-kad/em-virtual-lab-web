/**
 * Redraw a canvas when its own box changes (B1a). The shell observer alone is not
 * enough: opening a sheet, rotating the device or a drawer toggle can resize a
 * canvas without the shell's inline size changing, which used to leave a stale
 * backing store behind.
 */
import { useEffect } from 'preact/hooks';

export function useResizeRedraw(
  target: { current: HTMLElement | null } | (() => HTMLElement | null),
  redraw: () => void,
): void {
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(redraw);
    });
    const el = typeof target === 'function' ? target() : target.current;
    if (el) ro.observe(el);
    // canvases inside this box (or the box itself) are all covered by one observer
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  });
}
