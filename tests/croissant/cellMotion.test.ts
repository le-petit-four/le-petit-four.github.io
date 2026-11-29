// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { animateCellOut, CELL_EXIT_MS } from '../../src/apps/croissant/components/cellMotion';

// A deleted row waited for its animation's finish event, which needs
// animation frames; where frames are paused it stayed on screen.
describe('animateCellOut', () => {
  it('reports done once, even when the animation never finishes', () => {
    vi.useFakeTimers();
    try {
      const row = document.createElement('div');
      row.animate = (() => ({ addEventListener: () => {}, cancel: () => {} })) as any;
      const done = vi.fn();
      animateCellOut(row, done);
      expect(done).not.toHaveBeenCalled();
      vi.advanceTimersByTime(CELL_EXIT_MS + 120);
      expect(done).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(1000);
      expect(done).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
