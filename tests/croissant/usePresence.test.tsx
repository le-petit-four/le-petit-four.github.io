// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { usePresence, EXIT_MS } from '../../src/apps/croissant/hooks/usePresence';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.useRealTimers();
});

function Probe({ open }: { open: boolean }) {
  const { mounted, leaving } = usePresence(open);
  return mounted ? createElement('div', { id: 'p', 'data-leaving': String(leaving) }) : null;
}

// Panels used to unmount the moment they closed, so they had no exit.
describe('usePresence', () => {
  it('keeps a closed element for its exit, then removes it; reopening cancels the exit', () => {
    vi.useFakeTimers();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const probe = () => host!.querySelector('#p');
    const render = (open: boolean) => act(() => root!.render(createElement(Probe, { open })));

    render(false);
    expect(probe()).toBeNull();
    render(true);
    expect(probe()?.getAttribute('data-leaving')).toBe('false');

    render(false);
    expect(probe()?.getAttribute('data-leaving')).toBe('true');
    render(true);
    act(() => vi.advanceTimersByTime(EXIT_MS * 2));
    expect(probe()?.getAttribute('data-leaving')).toBe('false');

    render(false);
    act(() => vi.advanceTimersByTime(EXIT_MS));
    expect(probe()).toBeNull();
  });
});
