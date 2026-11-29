/**
 * Height animations for sidebar rows as they are created and deleted.
 *
 * A row opens from zero height when it is created and closes to zero height
 * when it is deleted, so the rows below it and the ghost "add" row glide to
 * their new places instead of jumping. The look of the change (dashed and
 * faint to solid, and back) is the `cell-enter` / `cell-exit` CSS in
 * index.css; this file only moves the box edges, which CSS keyframes cannot
 * do from an `auto` height.
 */

export const CELL_ENTER_MS = 220;
export const CELL_EXIT_MS = 200;
// The same curves as --ease-enter and --ease-move in index.css. Both start
// from zero speed, so a row deleted while still opening turns round smoothly.
const EASE_ENTER = 'cubic-bezier(0.3, 0, 0, 1)';
const EASE_MOVE = 'cubic-bezier(0.4, 0, 0.2, 1)';

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** The row's box edges as they are now: height, vertical padding, borders and the list gap below it. */
function openBox(row: HTMLElement): Keyframe {
  const cs = getComputedStyle(row);
  return {
    height: `${row.offsetHeight}px`,
    paddingTop: cs.paddingTop,
    paddingBottom: cs.paddingBottom,
    borderTopWidth: cs.borderTopWidth,
    borderBottomWidth: cs.borderBottomWidth,
    marginBottom: cs.marginBottom,
  };
}

const CLOSED_BOX: Keyframe = {
  height: '0px',
  paddingTop: '0px',
  paddingBottom: '0px',
  borderTopWidth: '0px',
  borderBottomWidth: '0px',
  marginBottom: '0px',
};

function canAnimate(row: HTMLElement | null): row is HTMLElement {
  return !!row && typeof row.animate === 'function' && !prefersReducedMotion();
}

/**
 * Open a newly mounted row from zero height. Call before the first paint.
 * Content is clipped while the box is shorter than it. Returns the animation,
 * or null when there is nothing to animate (reduced motion, no WAAPI).
 */
export function animateCellIn(row: HTMLElement | null): Animation | null {
  if (!canAnimate(row)) return null;
  const open = openBox(row);
  row.style.overflow = 'hidden';
  const animation = row.animate([CLOSED_BOX, open], { duration: CELL_ENTER_MS, easing: EASE_ENTER });
  // Unclip on finish only. It is cancelled when the row unmounts, or when the
  // row is deleted mid-way and animateCellOut takes over, which keeps the
  // clip; the cancel event arrives later and must not undo that.
  animation.addEventListener('finish', () => {
    row.style.overflow = '';
  });
  return animation;
}

/**
 * Close a row that is being deleted to zero height, then call `done` so the
 * caller can unmount it. `done` runs synchronously when there is nothing to
 * animate, and exactly once either way.
 */
export function animateCellOut(row: HTMLElement | null, done: () => void): Animation | null {
  if (!canAnimate(row)) {
    done();
    return null;
  }
  // Deleted while still opening (Enter, then Backspace at once): close from
  // the height it has reached, not from its full height, and stop the opening.
  const from = openBox(row);
  for (const running of row.getAnimations?.() ?? []) {
    if (!('animationName' in running)) running.cancel(); // script animations only, not the CSS ones
  }
  row.style.overflow = 'hidden';
  // `fill: forwards` holds the closed box until React removes the row, so it
  // cannot flash back open for a frame.
  const animation = row.animate([from, CLOSED_BOX], {
    duration: CELL_EXIT_MS,
    easing: EASE_MOVE,
    fill: 'forwards',
  });
  let called = false;
  let backstop = 0;
  const finish = () => {
    if (called) return;
    called = true;
    window.clearTimeout(backstop);
    done();
  };
  animation.addEventListener('finish', finish);
  animation.addEventListener('cancel', finish);
  // The finish event waits for animation frames, which a background tab or a
  // throttled embedded browser may not give; the row must still go.
  backstop = window.setTimeout(finish, CELL_EXIT_MS + 120);
  return animation;
}
