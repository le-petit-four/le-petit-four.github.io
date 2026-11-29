/**
 * Backspace in an empty cell: which cell goes, and which neighbour gets focus.
 * React-free so the decision can be unit tested directly.
 */

export type CaretPlacement = 'start' | 'end';

/**
 * One-shot request for an already mounted cell to take focus. The token makes
 * each request distinct; the row honours a request once and then asks the
 * store to clear it, so later renders never re-focus.
 */
export interface FocusRequest {
  token: number;
  caret: CaretPlacement;
}

export interface EmptyCellBackspacePlan {
  deleteId: string;
  focusId: string;
  caret: CaretPlacement;
}

/**
 * The previous cell takes focus with the caret at its end. The first cell is
 * never deleted this way (returns null), nor the only one: with nothing
 * above it, deleting it pulled every other row up under the caret, which
 * felt like the page jumping rather than the cell going. The delete button
 * still removes it. (Revisit if a first-cell Backspace should, say, merge
 * into the cell below or leave the caret in place; TODO.md.)
 */
export function planEmptyCellBackspace(ids: readonly string[], id: string): EmptyCellBackspacePlan | null {
  const index = ids.indexOf(id);
  if (index < 1) return null;
  return { deleteId: id, focusId: ids[index - 1], caret: 'end' };
}

/** Removes a cell by id. Shared by the delete button and the Backspace path. */
export function withoutCell<T extends { id: string }>(cells: T[], id: string): T[] {
  return cells.filter((c) => c.id !== id);
}

/**
 * Applies the plan to a cell list: removes the empty cell and attaches a focus
 * request to its neighbour. Returns the same array when nothing changes.
 */
export function applyEmptyCellBackspace<T extends { id: string; focusRequest?: FocusRequest }>(
  cells: T[],
  id: string,
  token: number
): T[] {
  const plan = planEmptyCellBackspace(cells.map((c) => c.id), id);
  if (!plan) return cells;
  return withoutCell(cells, plan.deleteId).map((c) =>
    c.id === plan.focusId ? { ...c, focusRequest: { token, caret: plan.caret } } : c
  );
}

/** Removes a cell's focus request. Returns the same array when there is none. */
export function clearCellFocusRequest<T extends { id: string; focusRequest?: FocusRequest }>(cells: T[], id: string): T[] {
  if (!cells.some((c) => c.id === id && c.focusRequest)) return cells;
  return cells.map((c) => {
    if (c.id !== id || !c.focusRequest) return c;
    const { focusRequest: _done, ...rest } = c;
    return rest as T;
  });
}
