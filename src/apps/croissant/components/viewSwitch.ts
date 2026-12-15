import { flushSync } from 'react-dom';
import { prefersReducedMotion } from '../../../shared/motion/reducedMotion';

/** What fills Croissant's main area. */
export interface MainViewState {
  mainView: 'graph' | 'sandbox';
  showInspector: boolean;
  astLayoutMode: 'full' | 'split';
}

/**
 * The graph is the base page; the Algebra CAS and the full-screen AST
 * Explorer are pages laid over it. The AST's split layout is still the graph
 * page (the graph keeps the top half).
 */
export function isBaseView(v: MainViewState): boolean {
  return v.mainView === 'graph' && (!v.showInspector || v.astLayoutMode === 'split');
}

/**
 * How a switch is layered:
 * - 'to-base': back to the graph. The graph is shown at once, pinned, and the
 *   page that covered it fades out on top.
 * - 'from-base': a page opens over the graph. The graph stays still underneath
 *   and the page fades and rises in on top.
 * - 'swap': one overlay page for another: the old fades out, the new rises in.
 */
export type ViewSwitchDirection = 'to-base' | 'from-base' | 'swap';

export function viewSwitchDirection(from: MainViewState, to: MainViewState): ViewSwitchDirection {
  if (isBaseView(to)) return 'to-base';
  if (isBaseView(from)) return 'from-base';
  return 'swap';
}

/** True when view switches can cross-fade (View Transitions API, motion allowed). */
export function canCrossFadeViews(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !prefersReducedMotion()
  );
}

const DIRECTION_CLASSES: Record<ViewSwitchDirection, string> = {
  'to-base': 'view-to-base',
  'from-base': 'view-from-base',
  swap: 'view-swap',
};

let current: ViewTransition | null = null;

/**
 * Runs `update` (React state setters that change which view fills <main>)
 * as a cross-fade between the old and new view (`main-view` in index.css),
 * layered by `direction`. The browser shows a snapshot of the old view while
 * the new one is built, so a view that is slow to mount (the Algebra CAS)
 * still fades instead of appearing at once. A switch made while one is
 * running ends the running one first. Without the API, or with reduced
 * motion, `update` runs as is.
 */
export function switchView(update: () => void, direction: ViewSwitchDirection = 'swap'): void {
  if (!canCrossFadeViews()) {
    update();
    return;
  }
  current?.skipTransition();
  const root = document.documentElement;
  const classes = ['view-switching', DIRECTION_CLASSES[direction]];
  root.classList.remove(...Object.values(DIRECTION_CLASSES));
  root.classList.add(...classes);
  const transition = document.startViewTransition(() => flushSync(update));
  current = transition;
  const done = () => {
    if (current !== transition) return;
    current = null;
    root.classList.remove(...classes);
  };
  transition.finished.finally(done);
  // In case it never finishes (a background tab does not render).
  window.setTimeout(done, 1000);
}
