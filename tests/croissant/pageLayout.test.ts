// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { closeTabBottom, followPointer, pageLayout, STACK_BELOW } from '../../src/apps/croissant/components/pageLayout';

// The sidebar used to keep its 420 px at any width, so on a phone the graph
// got no room at all.
describe('pageLayout', () => {
  it('stacks the graph over the cells on a phone held upright', () => {
    expect(pageLayout(375, 420)).toEqual({ stacked: true, sidebarWidth: 375 });
    expect(pageLayout(STACK_BELOW - 1, 420).stacked).toBe(true);
  });

  it('sits side by side from STACK_BELOW on, as on a phone on its side', () => {
    expect(pageLayout(740, 420)).toEqual({ stacked: false, sidebarWidth: 420 });
  });

  it('always leaves the graph at least 40% of the window', () => {
    for (let width = STACK_BELOW; width <= 1600; width += 40) {
      expect(width - pageLayout(width, 700).sidebarWidth).toBeGreaterThanOrEqual(width * 0.4);
    }
  });

  it('keeps the dragged width within its limits on a wide window', () => {
    expect(pageLayout(1600, 550).sidebarWidth).toBe(550);
    expect(pageLayout(1600, 100).sidebarWidth).toBe(320);
    expect(pageLayout(1600, 900).sidebarWidth).toBe(700);
  });
});

describe('closeTabBottom', () => {
  it('keeps the tab on screen when the keyboard fills the window', () => {
    expect(closeTabBottom(300, 800)).toBe(300);
    expect(closeTabBottom(300, 292)).toBe(8);
  });
});

describe('followPointer', () => {
  it('follows the finger that pressed, not another one on the screen', () => {
    const send = (type: string, pointerId: number, buttons = 1) =>
      window.dispatchEvent(Object.assign(new Event(type), { pointerId, buttons }));
    const onMove = vi.fn();
    followPointer({ pointerId: 1 }, onMove);
    send('pointermove', 2);
    send('pointerup', 2, 0);
    expect(onMove).not.toHaveBeenCalled();
    send('pointermove', 1);
    expect(onMove).toHaveBeenCalledTimes(1);
    send('pointerup', 1, 0);
    send('pointermove', 1);
    expect(onMove).toHaveBeenCalledTimes(1);
  });
});
