// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { holdDecision, holdProgress, PREVIEW_DELAY_MS, HOLD_MS, DRAG_DISTANCE, useHoldGesture } from '../../src/apps/macaron/components/useHoldGesture';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('whole-cell completion threshold', () => {
  it('a short click never completes and a held stationary release does', () => {
    expect(holdDecision(HOLD_MS - 1, 0)).toBe('tap');
    expect(holdDecision(HOLD_MS, 0)).toBe('complete');
  });
  it('shows no assembly during ordinary drag activation and takes 2–3 seconds to assemble', () => {
    expect(holdProgress(PREVIEW_DELAY_MS)).toBe(0);
    expect(holdProgress(HOLD_MS / 2)).toBeGreaterThan(0);
    expect(holdProgress(HOLD_MS)).toBe(1);
    expect(HOLD_MS).toBeGreaterThanOrEqual(2000);
    expect(HOLD_MS).toBeLessThanOrEqual(3000);
  });
  it('movement wins over a hold even after reaching the time threshold', () => {
    expect(holdDecision(HOLD_MS * 2, DRAG_DISTANCE)).toBe('drag');
    expect(holdDecision(HOLD_MS, DRAG_DISTANCE - 1)).toBe('complete');
  });
  it('commits only on a stationary release, never on a canceled or moved press', () => {
    const done=vi.fn(), tap=vi.fn();
    const clock=vi.spyOn(performance,'now').mockReturnValue(0);
    const host=document.createElement('div');
    document.body.append(host);
    const root=createRoot(host);
    function Test() {
      const g=useHoldGesture(done,tap);
      return <button onPointerDown={g.down} onPointerMove={g.move} onPointerUp={g.up} onPointerCancel={()=>g.cancel()} onClick={g.click}>Task</button>;
    }
    try {
      act(()=>root.render(<Test/>));
      const b=host.querySelector('button')!;
      function event(name:string,x=0) {
        act(()=>b.dispatchEvent(new PointerEvent(name,{bubbles:true,isPrimary:true,pointerId:1,button:0,clientX:x,clientY:0})));
      }
      function click() { act(()=>b.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))); }
      event('pointerdown');clock.mockReturnValue(200);event('pointerup');click();
      expect(tap).toHaveBeenCalledTimes(1);expect(done).not.toHaveBeenCalled();
      event('pointerdown');clock.mockReturnValue(1000);event('pointermove',DRAG_DISTANCE);event('pointerup',DRAG_DISTANCE);click();
      expect(done).not.toHaveBeenCalled();
      event('pointerdown');clock.mockReturnValue(2000);event('pointercancel');event('pointerup');click();
      expect(done).not.toHaveBeenCalled();
      event('pointerdown');clock.mockReturnValue(2000 + HOLD_MS);expect(done).not.toHaveBeenCalled();event('pointerup');click();
      expect(done).toHaveBeenCalledTimes(1);
      event('pointerdown');clock.mockReturnValue(2000 + HOLD_MS * 2);
      act(()=>window.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,clientX:DRAG_DISTANCE,clientY:0})));
      event('pointerup');click();expect(done).toHaveBeenCalledTimes(1);
    } finally { act(()=>root.unmount());host.remove();clock.mockRestore(); }
  });
});
