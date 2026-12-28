import { useSyncExternalStore } from 'react';

/**
 * How much of the page's bottom the phone's keyboard covers, in px. Safari
 * lays its keyboard over the page without shrinking it, so what is fixed to
 * the bottom ends up behind it. Zero without a keyboard, and while the page
 * is zoomed in, which shrinks the visual viewport too.
 */
export function keyboardInset(pageHeight: number, view: Pick<VisualViewport, 'height' | 'offsetTop' | 'scale'> | null | undefined): number {
  if (!view || view.scale > 1.01) return 0;
  return Math.max(0, Math.round(pageHeight - view.height - view.offsetTop));
}

const subscribe = (onChange: () => void) => {
  const view = window.visualViewport;
  view?.addEventListener('resize', onChange);
  view?.addEventListener('scroll', onChange);
  return () => {
    view?.removeEventListener('resize', onChange);
    view?.removeEventListener('scroll', onChange);
  };
};

export const useKeyboardInset = () =>
  useSyncExternalStore(subscribe, () => keyboardInset(document.documentElement.clientHeight, window.visualViewport));
