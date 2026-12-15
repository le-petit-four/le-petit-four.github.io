import { useEffect, useRef, useState, type PointerEvent, type MouseEvent } from 'react';
import { prefersReducedMotion } from '../../../shared/motion/reducedMotion';

export const HOLD_MS = 2400;
export const PREVIEW_DELAY_MS = 250;
export const DRAG_DISTANCE = 7;
export function holdDecision(elapsed: number, distance: number): 'drag' | 'complete' | 'tap' {
  return distance >= DRAG_DISTANCE ? 'drag' : elapsed >= HOLD_MS ? 'complete' : 'tap';
}

export function holdProgress(elapsed: number): number {
  return Math.max(0, Math.min(1, (elapsed - PREVIEW_DELAY_MS) / (HOLD_MS - PREVIEW_DELAY_MS)));
}

/** Pointer movement wins over a hold. Only release commits; canceled holds never do. */
export function useHoldGesture(onComplete?: () => void, onTap?: () => void) {
  const [progress, setProgress] = useState(0);
  const gesture = useRef<{ id: number; x: number; y: number; start: number } | null>(null);
  const frame = useRef(0);
  const suppress = useRef(false);
  function cancel(suppressClick = true) {
    if (gesture.current) suppress.current = suppressClick;
    gesture.current = null;
    cancelAnimationFrame(frame.current);
    setProgress(0);
  }
  useEffect(() => {
    const stop = () => cancel();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(); };
    const movement = (e: globalThis.PointerEvent) => {
      const g = gesture.current;
      if (g && g.id === e.pointerId && Math.hypot(e.clientX - g.x, e.clientY - g.y) >= DRAG_DISTANCE) stop();
    };
    window.addEventListener('pointermove', movement, true);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointermove', movement, true);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
      window.removeEventListener('keydown', key);
      cancelAnimationFrame(frame.current);
    };
  }, []);
  const distance = (e: PointerEvent) => gesture.current ? Math.hypot(e.clientX - gesture.current.x, e.clientY - gesture.current.y) : 0;
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    suppress.current = false;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: performance.now() };
    if (!onComplete) return;
    const tick = () => {
      if (!gesture.current) return;
      const p = holdProgress(performance.now() - gesture.current.start);
      setProgress(prefersReducedMotion() ? Number(p === 1) : p);
      if (p < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }
  function move(e: PointerEvent) {
    if (gesture.current?.id === e.pointerId && distance(e) >= DRAG_DISTANCE) cancel();
  }
  function up(e: PointerEvent) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const decision = holdDecision(performance.now() - g.start, distance(e));
    cancel(decision === 'drag' || (decision === 'complete' && !!onComplete));
    if (decision === 'complete') onComplete?.();
  }
  function click(e: MouseEvent) {
    if (suppress.current && e.detail !== 0) { suppress.current = false; e.preventDefault(); return; }
    if (e.detail === 0 && onComplete) onComplete();
    else onTap?.();
  }
  return { progress, down, move, up, click, cancel };
}
