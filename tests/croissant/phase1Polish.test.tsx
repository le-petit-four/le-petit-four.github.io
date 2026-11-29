// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { sortableRowStyle, settleDroppedRow, DROP_SETTLE_MS } from '../../src/apps/croissant/components/sortableRowStyle';
import CroissantLogo from '../../src/shared/logos/CroissantLogo';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

// A dragged row used to trail the pointer: dnd-kit gives the active row no
// transition, so Tailwind's `transition-all` animated every transform update.
describe('dragged row follows the pointer', () => {
  const t = { x: 0, y: 42, scaleX: 1, scaleY: 1 };

  it('never transitions transform on the dragged row', () => {
    for (const dnd of [undefined, 'transform 200ms ease']) {
      const style = sortableRowStyle(t, dnd, true, 10);
      expect(style.transition).not.toMatch(/transform|all/);
      expect(style.transition).toMatch(/scale/);
    }
  });

  it("keeps dnd-kit transitions on the other rows, alongside the row's own", () => {
    const style = sortableRowStyle(t, 'transform 200ms ease', false, 1);
    expect(style.transition).toMatch(/^transform 200ms ease, /);
    expect(style.transition).toMatch(/background-color/);
    expect(style.transform).toBe('translate3d(0px, 42px, 0)');
  });
});

// On release the row used to jump from under the pointer to its slot.
describe('dropped row settles from where it was released', () => {
  function fakeRow(top: number) {
    const calls: unknown[][] = [];
    const row = {
      getBoundingClientRect: () => ({ top }),
      animate: (...args: unknown[]) => { calls.push(args); },
    } as unknown as HTMLElement;
    return { row, calls };
  }

  it('slides from the release position to the slot', () => {
    const { row, calls } = fakeRow(186);
    expect(settleDroppedRow(row, 200)).toBe(true);
    const [frames, opts] = calls[0] as [Keyframe[], KeyframeAnimationOptions];
    expect(frames).toEqual([{ translate: '0 14px' }, { translate: '0 0' }]);
    expect(opts.duration).toBe(DROP_SETTLE_MS);
  });

  it('does nothing when the row is already in place or missing', () => {
    const { row, calls } = fakeRow(200);
    expect(settleDroppedRow(row, 200.2)).toBe(false);
    expect(settleDroppedRow(null, 200)).toBe(false);
    expect(calls).toHaveLength(0);
  });
});

// The ridge lines' round caps used to stick out past the lune outline.
describe('Croissant logo ridges stay inside the lune', () => {
  function renderLogos(count: number) {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root!.render(createElement('div', null,
        ...Array.from({ length: count }, (_, i) => createElement(CroissantLogo, { key: i }))));
    });
  }

  it('clips the ridges to a clip path that exists', () => {
    renderLogos(1);
    const group = host!.querySelector('g[clip-path]')!;
    expect(group.querySelectorAll('line')).toHaveLength(3);
    const id = /url\(#(.+)\)/.exec(group.getAttribute('clip-path')!)![1];
    expect(host!.querySelector(`clipPath[id="${id}"] path`)).not.toBeNull();
  });

  it('gives each logo on a page its own clip id', () => {
    renderLogos(2);
    const ids = [...host!.querySelectorAll('clipPath')].map(c => c.id);
    expect(new Set(ids).size).toBe(2);
  });
});
