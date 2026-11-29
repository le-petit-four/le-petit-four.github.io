/**
 * A trailing debounce whose pending call can be delivered early with
 * `flush()` instead of being dropped. Components call `flush()` on blur and
 * on effect cleanup so an edit made just before a re-render or unmount still
 * reaches the store.
 */
export interface FlushableDebounce<T> {
  schedule(value: T): void;
  flush(): void;
  /** Drop the pending value without delivering it. */
  cancel(): void;
  hasPending(): boolean;
}

export function createFlushableDebounce<T>(delayMs: number, deliver: (value: T) => void): FlushableDebounce<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: { value: T } | null = null;

  const clear = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const flush = () => {
    clear();
    if (!pending) return;
    const { value } = pending;
    pending = null;
    deliver(value);
  };

  return {
    schedule(value: T) {
      clear();
      pending = { value };
      timer = setTimeout(flush, delayMs);
    },
    flush,
    cancel() {
      clear();
      pending = null;
    },
    hasPending: () => pending !== null,
  };
}
