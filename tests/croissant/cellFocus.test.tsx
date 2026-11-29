// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import TextCellInput from '../../src/apps/croissant/components/TextCellInput';
import PlainCellInput from '../../src/apps/croissant/components/PlainCellInput';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

function mount() {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  return root;
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  document.body.innerHTML = '';
});

// A3: a Markdown cell used to re-focus itself and flip back to raw mode on
// every render because `isFocused` was a standing prop. Focus is now a
// one-shot request honoured only on mount.
describe('A3: Markdown cell focus is one-shot', () => {
  function renderText(r: Root, value: string, mode: 'raw' | 'preview', onChange: (v: string, m?: 'raw' | 'preview') => void, autoFocus = false) {
    act(() => {
      r.render(
        createElement('div', null,
          createElement('input', { id: 'other' }),
          createElement(TextCellInput, { value, mode, onChange, autoFocus }),
        ),
      );
    });
  }

  it('Done leaves the cell in preview and survives parent re-renders with new inline callbacks', () => {
    const r = mount();
    let mode: 'raw' | 'preview' = 'raw';
    const onChange = vi.fn((_v: string, m?: 'raw' | 'preview') => { if (m) mode = m; });
    renderText(r, '# Hi', mode, onChange, true);
    expect(document.activeElement?.tagName).toBe('TEXTAREA');

    const done = [...document.querySelectorAll('button')].find(b => b.textContent === 'Done')!;
    act(() => done.click());
    expect(onChange).toHaveBeenLastCalledWith('# Hi', 'preview');

    // Parent re-renders with the new mode and a brand-new inline onChange.
    renderText(r, '# Hi', mode, (v, m) => onChange(v, m), true);
    renderText(r, '# Hi', mode, (v, m) => onChange(v, m), true);
    expect(document.querySelector('textarea')).toBeNull();
    expect(mode).toBe('preview');
  });

  it('Escape leaves the cell in preview', () => {
    const r = mount();
    let mode: 'raw' | 'preview' = 'raw';
    const onChange = vi.fn((_v: string, m?: 'raw' | 'preview') => { if (m) mode = m; });
    renderText(r, 'note', mode, onChange, true);
    const ta = document.querySelector('textarea')!;
    act(() => { ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    renderText(r, 'note', mode, (v, m) => onChange(v, m), true);
    expect(mode).toBe('preview');
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('does not steal focus back when another control is focused and the parent re-renders', () => {
    const r = mount();
    const onChange = vi.fn();
    renderText(r, 'abc', 'raw', onChange, true);
    expect(document.activeElement?.tagName).toBe('TEXTAREA');
    const other = document.getElementById('other') as HTMLInputElement;
    act(() => other.focus());
    renderText(r, 'abcd', 'raw', () => onChange(), true);
    renderText(r, 'abcde', 'raw', () => onChange(), true);
    expect(document.activeElement).toBe(other);
  });
});

describe('A3: plain cell focus is one-shot', () => {
  it('autofocuses on mount only and does not reclaim focus on re-render', () => {
    const r = mount();
    const render = (value: string) =>
      act(() => {
        r.render(
          createElement('div', null,
            createElement('input', { id: 'other' }),
            createElement(PlainCellInput, { value, onChange: () => {}, autoFocus: true }),
          ),
        );
      });
    render('a');
    expect(document.activeElement?.tagName).toBe('TEXTAREA');
    const other = document.getElementById('other') as HTMLInputElement;
    act(() => other.focus());
    render('ab');
    expect(document.activeElement).toBe(other);
  });
});

describe('C: Markdown caret is restored synchronously', () => {
  it('places the caret between an inserted pair before the next keystroke', () => {
    const r = mount();
    let value = 'x';
    const render = () =>
      act(() => {
        r.render(createElement(TextCellInput, { value, mode: 'raw', onChange: (v: string) => { value = v; render(); }, autoFocus: true }));
      });
    render();
    const ta = document.querySelector('textarea')!;
    ta.setSelectionRange(1, 1);
    act(() => { ta.dispatchEvent(new KeyboardEvent('keydown', { key: '$', bubbles: true, cancelable: true })); });
    // No animation frame has run; the caret must already be inside the pair.
    expect(value).toBe('x$$');
    expect(ta.selectionStart).toBe(2);
    expect(ta.selectionEnd).toBe(2);
  });
});
