// @vitest-environment happy-dom
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGraphGestures } from '../../src/apps/croissant/hooks/useGraphGestures';
import type { GraphView } from '../../src/apps/croissant/engine/graphView';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HOME: GraphView = { min: { x: -10, y: -10 }, max: { x: 10, y: 10 } };
let view: GraphView;
const glideTo = vi.fn();
let root: Root;
let el: HTMLElement;

function Graph() {
  const ref = useRef<HTMLDivElement>(null);
  useGraphGestures(ref, { get: () => view, set: (v) => { view = v; }, glideTo, stop: () => {} });
  return <div ref={ref} />;
}

const width = () => view.max.x - view.min.x;

function send(type: string, pointerId: number, clientX: number, clientY: number, time = 0, pointerType = 'touch', button = 0) {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(e, { pointerId, clientX, clientY, pointerType, button });
  Object.defineProperty(e, 'timeStamp', { value: time });
  el.dispatchEvent(e);
}

beforeEach(() => {
  view = HOME;
  glideTo.mockClear();
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root.render(<Graph />));
  el = host.firstElementChild as HTMLElement;
  Object.defineProperty(el, 'clientWidth', { value: 200 });
  Object.defineProperty(el, 'clientHeight', { value: 200 });
  el.setPointerCapture = () => {};
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
});

describe('useGraphGestures', () => {
  it('zooms with two fingers', () => {
    send('pointerdown', 1, 80, 100);
    send('pointerdown', 2, 120, 100);
    send('pointermove', 1, 60, 100);
    send('pointermove', 2, 140, 100);
    expect(width()).toBeCloseTo(10);
  });

  // The graph followed one position for every finger, so it jumped between them.
  it('does not jump when a finger lands or lifts, and the one left still pans', () => {
    send('pointerdown', 1, 20, 100);
    send('pointerdown', 2, 180, 100);
    expect(view).toEqual(HOME);
    send('pointerup', 1, 20, 100);
    send('pointermove', 2, 180, 100);
    expect(view).toEqual(HOME);
    send('pointermove', 2, 160, 100);
    expect(view.min.x).toBeCloseTo(-8);
    expect(width()).toBeCloseTo(20);
  });

  it('leaves a third finger out', () => {
    send('pointerdown', 1, 80, 100);
    send('pointerdown', 2, 120, 100);
    send('pointerdown', 3, 10, 10);
    send('pointermove', 3, 90, 190);
    expect(view.min.x).toBeCloseTo(-10);
    expect(width()).toBeCloseTo(20);
  });

  it('zooms in where it is double tapped', () => {
    send('pointerdown', 1, 50, 100, 0);
    send('pointerup', 1, 50, 100, 60);
    expect(glideTo).not.toHaveBeenCalled();
    send('pointerdown', 2, 52, 100, 180);
    send('pointerup', 2, 52, 100, 240);
    const target = glideTo.mock.calls[0][0] as GraphView;
    expect(target.max.x - target.min.x).toBeCloseTo(10);
  });

  it('does not take a pinch, slow taps or taps far apart for a double tap', () => {
    for (const time of [0, 100]) {
      send('pointerdown', 1, 80, 100, time);
      send('pointerdown', 2, 120, 100, time);
      send('pointerup', 1, 80, 100, time + 40);
      send('pointerup', 2, 120, 100, time + 40);
    }
    for (const [x, time] of [[50, 1000], [50, 1600], [150, 1750]]) {
      send('pointerdown', 1, x, 100, time);
      send('pointerup', 1, x, 100, time + 40);
    }
    expect(glideTo).not.toHaveBeenCalled();
  });

  it('pans with the left mouse button only', () => {
    send('pointerdown', 1, 100, 100, 0, 'mouse', 2);
    send('pointermove', 1, 150, 100, 0, 'mouse');
    expect(view).toEqual(HOME);
  });

  it('zooms with a Safari trackpad pinch, but not twice during a touch pinch', () => {
    const gesture = (type: string, scale: number) =>
      el.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { scale, clientX: 100, clientY: 100 }));
    gesture('gesturestart', 1);
    gesture('gesturechange', 1.5);
    gesture('gesturechange', 2);
    expect(width()).toBeCloseTo(10);
    send('pointerdown', 1, 80, 100);
    gesture('gesturestart', 1);
    gesture('gesturechange', 2);
    expect(width()).toBeCloseTo(10);
  });
});
