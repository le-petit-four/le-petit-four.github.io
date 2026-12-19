// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ComponentType } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import PlainCellInput from '../../src/apps/croissant/components/PlainCellInput';
import TextCellInput from '../../src/apps/croissant/components/TextCellInput';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; });

function pressEnter(Input: ComponentType<any>, init: object) {
  const onEnter = vi.fn();
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(createElement(Input, { value: 'ni hao', onChange: () => {}, onEnter })));
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init });
  act(() => { host.querySelector('textarea')!.dispatchEvent(event); });
  return { onEnter, event };
}

// In Chinese input Enter keeps the typed letters. It also used to open a new
// cell and move focus there mid-composition, and the letters appeared twice.
// (Math cells share the guard; MathLive has no element under test.)
describe.each([['plain', PlainCellInput], ['text', TextCellInput]] as [string, ComponentType<any>][])('Enter in a %s cell', (_name, Input) => {
  it('is left to the input method while composing', () => {
    const { onEnter, event } = pressEnter(Input, { isComposing: true });
    expect(onEnter).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
  it('is left to the input method in Safari, which has already ended the composition', () => {
    expect(pressEnter(Input, { keyCode: 229 }).onEnter).not.toHaveBeenCalled();
  });
  it('makes a new cell otherwise', () => {
    expect(pressEnter(Input, { keyCode: 13 }).onEnter).toHaveBeenCalledOnce();
  });
});
