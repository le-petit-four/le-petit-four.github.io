/**
 * What the engine has to say about a cell, as a code and its values rather
 * than a sentence, so it can be shown in any language (and a cell keeps its
 * message when the language changes). The wording is in `messages/`.
 */
export type EngineMessage =
  // Errors: the input cannot be read or drawn.
  | { code: 'unbalanced-brackets' }
  | { code: 'incomplete' }
  | { code: 'empty-function'; name: string }
  | { code: 'unknown-symbols'; names: string[] }
  | { code: 'inequality' }
  | { code: 'unsupported'; name: string }
  /** A 2x2 matrix is drawn once, as a transformation, so it cannot read x or y. */
  | { code: 'matrix-not-constant' }
  /** A matrix entry is not a finite real number, such as `sqrt(-1)`. */
  | { code: 'matrix-not-real' }
  /** A scalar with no `=` is drawn as y = f(x), so it cannot read y. */
  | { code: 'expression-uses-y' }
  /** An error code of the Cortex parser, such as `unexpected-operator`. */
  | { code: 'syntax'; cortex: string }
  /** A library's own words; they stay in English. */
  | { code: 'other'; detail: string }
  // Notes: valid input that is shown but not evaluated or drawn.
  | { code: 'not-evaluated'; what: NotEvaluated }
  | { code: 'vector-size'; size: number }
  | { code: 'matrix-size'; rows: number; cols: number }
  // Warnings: the cell is valid, but this browser cannot draw it.
  | { code: 'no-webgl' }
  | { code: 'gpu'; detail: string };

export type NotEvaluated = 'integrals' | 'derivatives' | 'limits' | 'sums' | 'products' | 'determinants';

export class EngineError extends Error {
  readonly detail: EngineMessage;
  constructor(detail: EngineMessage) {
    super(JSON.stringify(detail));
    this.name = 'EngineError';
    this.detail = detail;
  }
}
