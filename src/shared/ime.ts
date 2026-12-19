/** The parts of a DOM or React keyboard event this needs. */
interface KeyEvent {
  isComposing?: boolean;
  keyCode: number;
  nativeEvent?: { isComposing?: boolean };
}

/**
 * True while a key belongs to an input method (Chinese, Japanese, Korean or a
 * dead key). In Chinese input Enter keeps the typed letters as they are, in
 * Japanese it accepts the conversion, and Escape cancels, so none may act on
 * the page. Moving focus on that Enter can also put the unfinished text in
 * the newly focused field. Safari ends the composition before it sends the
 * key, so `isComposing` is already false there; key code 229 still marks it.
 */
export function isImeKey(e: KeyEvent): boolean {
  return !!(e.isComposing || e.nativeEvent?.isComposing) || e.keyCode === 229;
}
