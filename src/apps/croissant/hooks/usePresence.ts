import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../components/cellMotion';

/** How long a `pop-closed` exit runs (index.css, 150 ms), plus a frame of slack. */
export const EXIT_MS = 170;

/**
 * Keeps something mounted for a short exit animation after it is closed.
 * `mounted` says whether to render it, `leaving` whether to render it with
 * its exit classes (`pop-closed`, and `inert` so it takes no focus or
 * clicks). Reopening while it leaves brings it straight back.
 */
export function usePresence(open: boolean, exitMs: number = EXIT_MS): { mounted: boolean; leaving: boolean } {
  const [shown, setShown] = useState(open);
  // Adjusting state during render (React's documented pattern), so an opened
  // element is in the very commit that opened it.
  if (open && !shown) setShown(true);

  useEffect(() => {
    if (open || !shown) return;
    const timer = window.setTimeout(() => setShown(false), prefersReducedMotion() ? 0 : exitMs);
    return () => window.clearTimeout(timer);
  }, [open, shown, exitMs]);

  return { mounted: open || shown, leaving: !open && shown };
}
