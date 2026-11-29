import type { CSSProperties } from 'react';
import { CSS, type Transform } from '@dnd-kit/utilities';

/** Transitions the row runs itself: hover/focus colours and the lift on drag. */
const OWN_TRANSITIONS = 'background-color 150ms ease, border-color 150ms ease, box-shadow 150ms ease, scale 150ms ease';

/**
 * Inline style for a sortable sidebar row.
 *
 * dnd-kit moves the dragged row by rewriting `transform` on every pointer
 * move. If `transform` were transitioned while dragging, each move would be
 * animated instead of applied and the row would trail the pointer, so the
 * dragged row transitions only its own properties (the lift and shadow).
 * Otherwise dnd-kit's transform transition (rows sliding out of the way, the
 * dropped row settling into its slot) runs alongside them. The inline value
 * replaces any transition from the class list, so it lists both.
 */
export function sortableRowStyle(
  transform: Transform | null,
  transition: string | undefined,
  isDragging: boolean,
  zIndex: number,
): CSSProperties {
  return {
    transform: CSS.Translate.toString(transform),
    transition: isDragging || !transition ? OWN_TRANSITIONS : `${transition}, ${OWN_TRANSITIONS}`,
    zIndex,
  };
}

/** How long a dropped row takes to settle into its slot. */
export const DROP_SETTLE_MS = 200;

/**
 * Slide a dropped row from where it was released into its slot.
 *
 * On release dnd-kit clears the row's drag transform and the list reorders in
 * the same commit, so without this the row jumps from under the pointer to its
 * slot. dnd-kit's own layout animation would start from the row's old slot
 * instead, so this is a FLIP: `releasedTop` is the row's viewport top at
 * release (dnd-kit's translated rect); call it after the commit, before the
 * next paint, and the row is moved back there with the independent `translate`
 * property and eased to rest. Returns false when there is nothing to animate.
 */
export function settleDroppedRow(row: HTMLElement | null, releasedTop: number): boolean {
  if (!row || typeof row.animate !== 'function') return false;
  const dy = releasedTop - row.getBoundingClientRect().top;
  if (!Number.isFinite(dy) || Math.abs(dy) < 0.5) return false;
  row.animate(
    [{ translate: `0 ${dy}px` }, { translate: '0 0' }],
    { duration: DROP_SETTLE_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  );
  return true;
}
