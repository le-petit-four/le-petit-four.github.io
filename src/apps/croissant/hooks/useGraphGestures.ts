import { useEffect, useRef, type RefObject } from 'react';
import { followFingers, zoomAt, type GraphView, type Point } from '../engine/graphView';

interface GraphViewport {
  get: () => GraphView;
  /** Shows a view at once: the graph follows the hand. */
  set: (view: GraphView) => void;
  /** Glides to a view. */
  glideTo: (view: GraphView) => void;
  /** Stops a glide: the hand takes over. */
  stop: () => void;
}

/** A press shorter and stiller than this is a tap. */
const TAP_MS = 250;
const TAP_DRIFT = 10;
/** The second tap of a double tap comes this soon and this near. */
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_GAP = 32;
/** How much of the plane shows after a double tap. */
const DOUBLE_TAP_ZOOM = 1 / 2;

/** Safari's own pinch event; other browsers send a wheel event with `ctrlKey`. */
type SafariGestureEvent = Event & { scale: number; clientX: number; clientY: number };

/**
 * Moves the graph by hand: drag to pan, two fingers to pan and zoom, double
 * tap to zoom in, wheel or trackpad pinch to zoom.
 */
export function useGraphGestures(target: RefObject<HTMLElement | null>, viewport: GraphViewport): void {
  const latest = useRef(viewport);
  useEffect(() => { latest.current = viewport; });

  useEffect(() => {
    const el = target.current;
    if (!el) return;

    // In the order they went down; the first two move the graph.
    const fingers = new Map<number, Point>();
    let press: { at: Point; time: number } | null = null;
    let lastTap: { at: Point; time: number } | null = null;

    const size = () => ({ width: el.clientWidth, height: el.clientHeight });
    const hasSize = () => el.clientWidth > 0 && el.clientHeight > 0;
    const place = (e: { clientX: number; clientY: number }): Point => {
      const rect = el.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
    const zoom = (factor: number, at: Point) => {
      if (!hasSize()) return;
      latest.current.stop();
      latest.current.set(zoomAt(latest.current.get(), factor, at, size()));
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      latest.current.stop();
      const at = place(e);
      fingers.set(e.pointerId, at);
      press = e.pointerType === 'touch' && fingers.size === 1 ? { at, time: e.timeStamp } : null;
      if (!press) lastTap = null;
      el.setPointerCapture(e.pointerId);
    };

    const move = (e: PointerEvent) => {
      if (!fingers.has(e.pointerId) || !hasSize()) return;
      const before = [...fingers.values()].slice(0, 2);
      const at = place(e);
      fingers.set(e.pointerId, at);
      if (press && apart(press.at, at) > TAP_DRIFT) press = null;
      latest.current.set(followFingers(latest.current.get(), before, [...fingers.values()].slice(0, 2), size()));
    };

    const up = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return;
      const tapped = press && e.timeStamp - press.time < TAP_MS ? press : null;
      press = null;
      if (!tapped) {
        lastTap = null;
        return;
      }
      if (lastTap && tapped.time - lastTap.time < DOUBLE_TAP_MS && apart(tapped.at, lastTap.at) < DOUBLE_TAP_GAP) {
        lastTap = null;
        if (hasSize()) latest.current.glideTo(zoomAt(latest.current.get(), DOUBLE_TAP_ZOOM, tapped.at, size()));
      } else {
        lastTap = { at: tapped.at, time: e.timeStamp };
      }
    };

    // The browser took the finger (a system gesture, a call): not a tap.
    const cancel = (e: PointerEvent) => {
      if (fingers.delete(e.pointerId)) press = lastTap = null;
    };

    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      // `ctrlKey` marks a trackpad pinch.
      zoom(e.ctrlKey ? Math.exp(e.deltaY * 0.005) : e.deltaY > 0 ? 1.1 : 1 / 1.1, place(e));
    };

    // A trackpad pinch in Safari on a Mac. On a phone these come along with
    // the pointer events above, which already do the work.
    let lastScale = 1;
    const gestureStart = (e: Event) => {
      e.preventDefault();
      lastScale = 1;
    };
    const gestureChange = (e: Event) => {
      e.preventDefault();
      if (fingers.size > 0) return;
      const { scale } = e as SafariGestureEvent;
      if (!(scale > 0)) return;
      zoom(lastScale / scale, place(e as SafariGestureEvent));
      lastScale = scale;
    };

    const stopListening = new AbortController();
    const { signal } = stopListening;
    el.addEventListener('pointerdown', down, { signal });
    el.addEventListener('pointermove', move, { signal });
    el.addEventListener('pointerup', up, { signal });
    el.addEventListener('pointercancel', cancel, { signal });
    el.addEventListener('lostpointercapture', cancel, { signal });
    // Not passive: these must keep the browser from zooming the page.
    el.addEventListener('wheel', wheel, { passive: false, signal });
    el.addEventListener('gesturestart', gestureStart, { passive: false, signal });
    el.addEventListener('gesturechange', gestureChange, { passive: false, signal });
    return () => stopListening.abort();
  }, [target]);
}
