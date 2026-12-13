/**
 * Media-query hook: the sidebar is a column of cards on desktop and a set of
 * accordions on a phone (Phase 1 §4.1). Rendering the right structure beats
 * forcing one structure to behave like the other with CSS overrides.
 */
import { useEffect, useState } from 'preact/hooks';

export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => (typeof window === 'undefined' ? false : window.matchMedia(query).matches));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = (): void => setMatch(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return match;
}
