import type { CaretPlacement } from '../hooks/emptyCellBackspace';

/** Imperative handle each cell input exposes to its row. */
export interface CellInputHandle {
  /** Focuses the editor and puts the caret at the start or end of its content. */
  focusAt(caret: CaretPlacement): void;
}
