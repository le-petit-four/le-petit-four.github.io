import type { PointerEvent, SyntheticEvent } from 'react';
import { pointerWithin, type CollisionDetection, type DraggableSyntheticListeners, type DropAnimation, type Modifier } from '@dnd-kit/core';
import { CSS, getEventCoordinates } from '@dnd-kit/utilities';
import { releaseHold } from './useHoldGesture';

/**
 * Starts a drag from anywhere on a task's card, except its menu and delete
 * button (`data-no-drag`). Touch drags only from the pastry
 * (`data-drag-handle`), so a swipe over a card still scrolls the page.
 */
export function cardDragStart(listeners: DraggableSyntheticListeners) {
  return (e: PointerEvent) => {
    const target = e.target as Element;
    // A menu's portal bubbles through React but is not inside the card.
    if (!e.currentTarget.contains(target) || target.closest('[data-no-drag]')) return;
    if (e.pointerType === 'touch' && !target.closest('[data-drag-handle]')) return;
    if (!target.closest('[data-drag-handle]')) releaseHold();
    (listeners?.onPointerDown as ((e: SyntheticEvent) => void) | undefined)?.(e);
  };
}

/** The place under the pointer wins over the box around it. */
export const placeFirst: CollisionDetection = args => {
  const hits = pointerWithin(args);
  const places = hits.filter(hit => String(hit.id).startsWith('place-'));
  return places.length ? places : hits;
};

/** Keeps the drag preview under the pointer wherever the card was picked up. */
export const centerOnPointer: Modifier = ({ activatorEvent, activeNodeRect, overlayNodeRect, transform }) => {
  const start = activatorEvent && getEventCoordinates(activatorEvent);
  if (!start || !activeNodeRect || !overlayNodeRect) return transform;
  return {
    ...transform,
    x: transform.x + start.x - activeNodeRect.left - overlayNodeRect.width / 2,
    y: transform.y + start.y - activeNodeRect.top - overlayNodeRect.height / 2,
  };
};

/** The size and view of the pastry that was picked up, so the one under the
 * pointer looks like the same one, lifted out of its card. */
export function liftedPastry(activator: Event): { width: number; overhead: boolean } {
  const card = activator.target instanceof Element ? activator.target.closest('[data-drag-card]') : null;
  const art = card?.querySelector<SVGSVGElement>('[data-drag-handle] svg');
  return { width: art?.getBoundingClientRect().width || 80, overhead: art?.dataset.view === 'top' };
}

export const LANDING_MS = 220;

/** Lands the dropped pastry on the one in its card, at that one's size. The
 * card keeps its own hidden (`data-landing` in index.css) until then. */
export const landOnPastry: DropAnimation = {
  duration: LANDING_MS,
  easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
  keyframes({ active, dragOverlay, transform: { initial, final } }) {
    const handle = active.node.querySelector<HTMLElement>('[data-drag-handle]');
    const art = handle?.querySelector('svg');
    if (!handle || !art) return [{ transform: CSS.Transform.toString(initial) }, { transform: CSS.Transform.toString(final) }];
    const wrapper = dragOverlay.node.getBoundingClientRect();
    const held = dragOverlay.rect;
    const scale = (parseFloat(getComputedStyle(art).width) || held.width) / held.width;
    // Offsets rather than a rectangle: the pastry may be gliding from its old place.
    const to = {
      x: active.rect.left + active.node.clientLeft + handle.offsetLeft + handle.offsetWidth / 2,
      y: active.rect.top + active.node.clientTop + handle.offsetTop + handle.offsetHeight / 2,
    };
    // The wrapper scales about its own center, which is not the pastry's.
    const center = { x: wrapper.left + wrapper.width / 2, y: wrapper.top + wrapper.height / 2 };
    const from = { x: held.left + held.width / 2, y: held.top + held.height / 2 };
    return [{ transform: CSS.Transform.toString(initial) }, { transform: CSS.Transform.toString({
      x: initial.x + to.x - center.x - scale * (from.x - center.x),
      y: initial.y + to.y - center.y - scale * (from.y - center.y),
      scaleX: scale, scaleY: scale,
    }) }];
  },
  sideEffects({ active }) {
    active.node.toggleAttribute('data-landing', true);
    return () => active.node.removeAttribute('data-landing');
  },
};
