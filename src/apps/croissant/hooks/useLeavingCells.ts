import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

/**
 * A deleted cell that is still on screen while its row closes. The cell is
 * already gone from the page's state (the graph drops it at once); this only
 * keeps its row in the sidebar list for the length of the exit animation.
 */
export interface LeavingCell<T extends { id: string }> {
  cell: T;
  /** Id of the row shown just above it when it was deleted; null at the top. */
  anchorId: string | null;
  /** Its position in the shown list when it was deleted; used once the anchor is gone too. */
  index: number;
}

export interface ShownCell<T> {
  cell: T;
  leaving: boolean;
}

/**
 * The rows to show: the live cells, with each leaving cell put back where it
 * was, below its anchor. Anchors can themselves be leaving (Backspace through
 * several empty cells), so placement repeats until nothing more can be
 * placed; a cell whose anchor has finished leaving falls back to its index.
 * A leaving id that is live again is dropped.
 */
export function withLeavingCells<T extends { id: string }>(
  cells: readonly T[],
  leaving: readonly LeavingCell<T>[],
): ShownCell<T>[] {
  const shown: ShownCell<T>[] = cells.map((cell) => ({ cell, leaving: false }));
  if (leaving.length === 0) return shown;
  const has = (id: string) => shown.some((s) => s.cell.id === id);

  let pending = leaving.filter((l) => !has(l.cell.id));
  let placed = true;
  while (pending.length > 0 && placed) {
    placed = false;
    pending = pending.filter((l) => {
      const at = l.anchorId === null ? 0 : shown.findIndex((s) => s.cell.id === l.anchorId) + 1;
      if (l.anchorId !== null && at === 0) return true;
      shown.splice(at, 0, { cell: l.cell, leaving: true });
      placed = true;
      return false;
    });
  }
  for (const l of pending) {
    shown.splice(Math.min(l.index, shown.length), 0, { cell: l.cell, leaving: true });
  }
  return shown;
}

/**
 * Keeps deleted rows on screen until their exit animation ends. Call
 * `markLeaving(id)` just before deleting the cell from state (the shown list
 * from the last render is where its position is read), and `finishLeaving(id)`
 * from the row when its animation is done. Both are stable.
 */
export function useLeavingCells<T extends { id: string }>(cells: readonly T[]) {
  const [leaving, setLeaving] = useState<LeavingCell<T>[]>([]);
  const shown = useMemo(() => withLeavingCells(cells, leaving), [cells, leaving]);

  const shownRef = useRef(shown);
  useLayoutEffect(() => {
    shownRef.current = shown;
  }, [shown]);

  const markLeaving = useCallback((id: string) => {
    const list = shownRef.current;
    const index = list.findIndex((s) => s.cell.id === id && !s.leaving);
    if (index < 0) return;
    const entry: LeavingCell<T> = {
      cell: list[index].cell,
      anchorId: index > 0 ? list[index - 1].cell.id : null,
      index,
    };
    setLeaving((prev) => [...prev.filter((l) => l.cell.id !== id), entry]);
  }, []);

  const finishLeaving = useCallback((id: string) => {
    setLeaving((prev) => (prev.some((l) => l.cell.id === id) ? prev.filter((l) => l.cell.id !== id) : prev));
  }, []);

  return { shown, markLeaving, finishLeaving };
}
