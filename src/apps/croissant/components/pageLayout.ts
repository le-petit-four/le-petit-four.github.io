/** Below this window width (Tailwind's `sm`) the graph sits above the cells instead of beside them. */
export const STACK_BELOW = 640;

const MIN_SIDEBAR = 320;
const MAX_SIDEBAR = 700;
/** The most of the window the sidebar may take, so the graph always has room. */
const MAX_SIDEBAR_SHARE = 0.6;

export interface PageLayout {
  stacked: boolean;
  /** Width of the cell list: the whole window when stacked. */
  sidebarWidth: number;
}

/**
 * Where the graph and the cells go. `preferredSidebar` is the width the user
 * dragged to; it is kept as chosen and only limited here, so it comes back
 * when the window is wide enough again.
 */
export function pageLayout(windowWidth: number, preferredSidebar: number): PageLayout {
  if (windowWidth < STACK_BELOW) return { stacked: true, sidebarWidth: windowWidth };
  const most = Math.min(MAX_SIDEBAR, Math.max(MIN_SIDEBAR, Math.floor(windowWidth * MAX_SIDEBAR_SHARE)));
  return { stacked: false, sidebarWidth: Math.min(most, Math.max(MIN_SIDEBAR, preferredSidebar)) };
}

/** Follows the pointer that `press` put down until it is let go, wherever it
 * moves. Other fingers on the screen are left out. */
export function followPointer(press: { pointerId: number }, onMove: (e: PointerEvent) => void): void {
  const move = (e: PointerEvent) => {
    if (e.pointerId !== press.pointerId) return;
    if ((e.buttons & 1) === 0) finish();
    else onMove(e);
  };
  const stop = (e: PointerEvent) => {
    if (e.pointerId === press.pointerId) finish();
  };
  const finish = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
    window.removeEventListener('blur', finish);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
  window.addEventListener('blur', finish);
}

/**
 * Where the "Close keyboard" tab goes: on the math keyboard's top edge, or
 * below its keys when the keyboard fills the window (a phone held sideways),
 * where the tab would be off screen and nothing else could close it.
 */
export function closeTabBottom(keyboardHeight: number, windowHeight: number): number {
  const TAB_HEIGHT = 48;
  return keyboardHeight + TAB_HEIGHT > windowHeight ? 8 : keyboardHeight;
}
