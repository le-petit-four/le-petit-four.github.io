import { useEffect, useRef, useState, type PointerEvent, type MouseEvent } from 'react';
import { prefersReducedMotion } from '../../../shared/motion/reducedMotion';

export const HOLD_MS = 2400;
export const PREVIEW_DELAY_MS = 250;
/** Movement that starts a drag from a fresh press. */
export const DRAG_DISTANCE = 7;
/** Movement that turns a running hold into a drag: a hand drifts over 2.4 s. */
export const HOLD_DRAG_DISTANCE = 28;

/** A quick pull is a drag at once. Once the assembly shows, the press is a
 * hold, and only a clear pull away from where it started turns it into a drag. */
export function dragDistance(elapsed: number): number {
  return elapsed < PREVIEW_DELAY_MS ? DRAG_DISTANCE : HOLD_DRAG_DISTANCE;
}

export function holdProgress(elapsed: number): number {
  return Math.max(0, Math.min(1, (elapsed - PREVIEW_DELAY_MS) / (HOLD_MS - PREVIEW_DELAY_MS)));
}

/** The press that can complete a task, shared with the drag sensor so both
 * always agree on whether a movement is a drag. */
let holding: { start: number; completed: boolean } | null = null;

/** A press that cannot complete a task, such as one beside the pastry. */
export function releaseHold() {
  holding = null;
}

/** The drag sensor reads `distance` on every movement. */
export const dragActivation = {
  get distance(): number {
    if (!holding) return DRAG_DISTANCE;
    // The press was spent on completing: it must not also pick the macaron up.
    return holding.completed ? Infinity : dragDistance(performance.now() - holding.start);
  },
};

/** Holding completes the task the moment the assembly is full, without waiting for the release. */
export function useHoldGesture(onComplete?: () => void, onTap?: () => void) {
  const [progress, setProgress] = useState(0);
  const gesture = useRef<{ id: number; x: number; y: number; start: number } | null>(null);
  const frame = useRef(0);
  const suppress = useRef(false);
  const complete = useRef(onComplete);
  useEffect(() => { complete.current = onComplete; });
  function cancel(suppressClick = true) {
    if (gesture.current) suppress.current = suppressClick;
    gesture.current = null;
    cancelAnimationFrame(frame.current);
    setProgress(0);
  }
  useEffect(() => {
    const stop = () => cancel();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(); };
    const distance = (e: globalThis.PointerEvent) => {
      const g = gesture.current;
      return g && g.id === e.pointerId ? Math.hypot(e.clientX - g.x, e.clientY - g.y) : 0;
    };
    // On the window, as a hold may drift off the edge of the pastry.
    const move = (e: globalThis.PointerEvent) => {
      const g = gesture.current;
      if (g && distance(e) >= dragDistance(performance.now() - g.start)) stop();
    };
    const up = (e: globalThis.PointerEvent) => {
      // A release after drifting is an abandoned hold, not a tap.
      if (gesture.current?.id === e.pointerId) cancel(distance(e) >= DRAG_DISTANCE);
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
      window.removeEventListener('keydown', key);
      cancelAnimationFrame(frame.current);
    };
  }, []);
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    suppress.current = false;
    const press = { id: e.pointerId, x: e.clientX, y: e.clientY, start: performance.now() };
    gesture.current = press;
    if (!onComplete) { releaseHold(); return; }
    const hold = { start: press.start, completed: false };
    holding = hold;
    const tick = () => {
      if (gesture.current !== press) return;
      const p = holdProgress(performance.now() - press.start);
      if (p === 1) {
        hold.completed = true;
        cancel();
        complete.current?.();
        return;
      }
      if (!prefersReducedMotion()) setProgress(p);
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }
  function click(e: MouseEvent) {
    if (suppress.current && e.detail !== 0) { suppress.current = false; e.preventDefault(); return; }
    if (e.detail === 0 && onComplete) onComplete();
    else onTap?.();
  }
  return { progress, down, click, cancel };
}
