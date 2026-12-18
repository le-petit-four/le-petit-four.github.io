// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { dragActivation, dragDistance, DRAG_DISTANCE, HOLD_DRAG_DISTANCE, HOLD_MS, holdProgress, PREVIEW_DELAY_MS, releaseHold, useHoldGesture } from '../../src/apps/macaron/components/useHoldGesture';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('shows no assembly during ordinary drag activation and takes 2–3 seconds to assemble', () => {
  expect(holdProgress(PREVIEW_DELAY_MS)).toBe(0);
  expect(holdProgress(HOLD_MS / 2)).toBeGreaterThan(0);
  expect(holdProgress(HOLD_MS)).toBe(1);
  expect(HOLD_MS).toBeGreaterThanOrEqual(2000);
  expect(HOLD_MS).toBeLessThanOrEqual(3000);
});

it('drags on a quick pull but needs a clear one during a hold', () => {
  expect(dragDistance(PREVIEW_DELAY_MS - 1)).toBe(DRAG_DISTANCE);
  expect(dragDistance(PREVIEW_DELAY_MS)).toBe(HOLD_DRAG_DISTANCE);
});

describe('a press on the pastry', () => {
  const done = vi.fn(), tap = vi.fn();
  let host: HTMLDivElement, root: Root;
  function Test() {
    const g = useHoldGesture(done, tap);
    return <button onPointerDown={g.down} onClick={g.click}>Task</button>;
  }
  const pointer = (type: string, x = 0) => act(() => {
    host.querySelector('button')!.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, button: 0, clientX: x, clientY: 0 }));
  });
  const click = () => act(() => { host.querySelector('button')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); });
  const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'] });
    vi.clearAllMocks();
    releaseHold();
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    act(() => root.render(<Test/>));
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

  it('completes when the assembly is full, before the release, and only once', () => {
    pointer('pointerdown'); wait(HOLD_MS - 100);
    expect(done).not.toHaveBeenCalled();
    wait(200);
    expect(done).toHaveBeenCalledTimes(1);
    // The same press must not then drag the finished macaron or select it.
    expect(dragActivation.distance).toBe(Infinity);
    wait(HOLD_MS); pointer('pointerup'); click();
    expect(done).toHaveBeenCalledTimes(1);
    expect(tap).not.toHaveBeenCalled();
  });

  it('keeps the hold through a slight drift and drops it on a clear pull', () => {
    pointer('pointerdown'); wait(1000); pointer('pointermove', HOLD_DRAG_DISTANCE - 1);
    expect(dragActivation.distance).toBe(HOLD_DRAG_DISTANCE);
    wait(HOLD_MS);
    expect(done).toHaveBeenCalledTimes(1);
    pointer('pointerup');
    pointer('pointerdown'); wait(1000); pointer('pointermove', HOLD_DRAG_DISTANCE); wait(HOLD_MS); pointer('pointerup'); click();
    expect(done).toHaveBeenCalledTimes(1);
    expect(tap).not.toHaveBeenCalled();
  });

  it('gives a quick pull to the drag at once', () => {
    pointer('pointerdown'); wait(100);
    expect(dragActivation.distance).toBe(DRAG_DISTANCE);
    pointer('pointermove', DRAG_DISTANCE); wait(HOLD_MS);
    expect(done).not.toHaveBeenCalled();
  });

  it('treats a short press as a tap and abandons an early release or a canceled pointer', () => {
    pointer('pointerdown'); wait(150); pointer('pointerup'); click();
    expect(tap).toHaveBeenCalledTimes(1);
    pointer('pointerdown'); wait(1500); pointer('pointerup'); wait(HOLD_MS);
    pointer('pointerdown'); wait(1500); pointer('pointercancel'); wait(HOLD_MS);
    expect(done).not.toHaveBeenCalled();
  });
});
