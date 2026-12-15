import { useLayoutEffect, useRef } from 'react';
import { prefersReducedMotion } from './reducedMotion';

/** Grow a genuinely new row, not a row remounted when changing views. */
export function useEnterRow<T extends HTMLElement>(enter: boolean) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const row = ref.current;
    if (!enter || !row || !row.animate || prefersReducedMotion()) return;
    const height = row.offsetHeight;
    const animation = row.animate(
      [{ height: '0px', opacity: 0, overflow: 'hidden' }, { height: `${height}px`, opacity: 1, overflow: 'hidden' }],
      { duration: 220, easing: 'cubic-bezier(0.3, 0, 0, 1)' },
    );
    // Cancellation rejects the WAAPI promises, including in a rapid view switch.
    void animation.ready?.catch(() => {});
    void animation.finished?.catch(() => {});
    return () => animation.cancel();
  }, [enter]);
  return ref;
}
