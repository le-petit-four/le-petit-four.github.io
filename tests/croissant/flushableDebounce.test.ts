import { describe, it, expect, vi, afterEach } from 'vitest';
import { createFlushableDebounce } from '../../src/apps/croissant/hooks/flushableDebounce';

// A4: MathInput delivers edits through this debounce. Before the fix the
// effect cleanup cleared the timer, so a re-render inside the 300 ms window
// silently dropped the edit; cleanup now calls flush().
describe('A4: flushable debounce never drops a pending edit', () => {
  afterEach(() => vi.useRealTimers());

  it('delivers only the latest value after the delay', () => {
    vi.useFakeTimers();
    const deliver = vi.fn();
    const d = createFlushableDebounce<string>(300, deliver);
    d.schedule('y=1');
    d.schedule('y=12');
    vi.advanceTimersByTime(299);
    expect(deliver).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(deliver).toHaveBeenCalledTimes(1);
    expect(deliver).toHaveBeenCalledWith('y=12');
  });

  it('flush() (used on effect cleanup / blur) delivers a pending edit immediately, once', () => {
    vi.useFakeTimers();
    const deliver = vi.fn();
    const d = createFlushableDebounce<string>(300, deliver);
    d.schedule('y=5');
    vi.advanceTimersByTime(50); // a re-render happens here
    d.flush();
    expect(deliver).toHaveBeenCalledWith('y=5');
    vi.advanceTimersByTime(1000);
    expect(deliver).toHaveBeenCalledTimes(1);
    expect(d.hasPending()).toBe(false);
  });

  it('flush() with nothing pending is a no-op; cancel() drops', () => {
    vi.useFakeTimers();
    const deliver = vi.fn();
    const d = createFlushableDebounce<string>(300, deliver);
    d.flush();
    d.schedule('x');
    d.cancel();
    vi.advanceTimersByTime(1000);
    expect(deliver).not.toHaveBeenCalled();
  });
});
