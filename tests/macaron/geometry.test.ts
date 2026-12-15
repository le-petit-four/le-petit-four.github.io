import { describe, expect, it } from 'vitest';
import { fillingPath } from '../../src/apps/macaron/components/fillingGeometry';
import { trayDragOffset, trayResizeDirection } from '../../src/apps/macaron/components/trayResize';

describe('Macaron assembly and box resizing',()=>{
  it('morphs from a rounded mound into the exact capsule bounds with the same cubic structure',()=>{
    const start=fillingPath(0), end=fillingPath(1), halfway=fillingPath(.5);
    const commands=(p:string)=>p.match(/[MLCZ]/g);
    expect(commands(start)).toEqual(commands(end));
    expect(commands(halfway)).toEqual(commands(end));
    expect(start).toContain('M 40 15 L 40 15');
    expect(halfway).toContain('M 40 19 L 53 19');
    expect(end).toContain('M 40 23 L 66 23');
    expect(end).toContain('71 28');
    expect(end).toContain('9 28');
    expect(end).toContain('L 14 33');
    expect(fillingPath(2)).toBe(end);
  });
  it('tracks normal movement one-to-one, clamps at the limit, and settles small movements',()=>{
    expect(trayDragOffset(40,140)).toBe(40);
    expect(trayDragOffset(180,140)).toBe(140);
    expect(trayResizeDirection(25,0)).toBe(1);
    expect(trayDragOffset(-40,140)).toBeCloseTo(-trayDragOffset(40,140));
    expect(trayDragOffset(100,0)).toBe(0);
    expect(trayResizeDirection(6,1)).toBe(0);
    expect(trayResizeDirection(15,0)).toBe(0);
    expect(trayResizeDirection(15,.5)).toBe(1);
    expect(trayResizeDirection(-15,-.5)).toBe(-1);
  });
});
