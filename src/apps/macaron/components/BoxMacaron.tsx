import { useLayoutEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../../shared/motion/reducedMotion';
import { fillingPath } from './fillingGeometry';
import { flavourTones } from './flavours';
import type { Flavour } from '../model/day';

const ticks = (y: number) => Array.from({ length: 15 }, (_, i) =>
  <line key={i} x1={11 + i * 4.2} y1={y + 1.8} x2={10 + i * 4.2} y2={y + 4.2}/>);
const top = 'M6 17 C6 0 74 0 74 17 Z';
const bottom = 'M6 39 C6 56 74 56 74 39 Z';

/**
 * A step's pastry: a bite-size macaron in its task's colors, with smooth
 * shells and no ruffled feet, so it never reads as a main task.
 */
function StepPastry({ shell, edge, overhead, pipe, press, topOpacity }: { shell: string; edge: string; overhead: boolean; pipe: number; press: number; topOpacity: number }) {
  if (overhead) return <>
    <circle data-pastry-part="shell" cx="40" cy="40" r="20" fill={shell} stroke={edge} strokeWidth="1.6" strokeDasharray={topOpacity === 1 ? undefined : '3 2'}/>
    <circle data-pastry-part="filling" cx="40" cy="40" r={6 + 14 * press} fill="currentColor" opacity={pipe}/>
    <circle cx="40" cy="40" r="17" fill={shell} opacity={topOpacity}/>
  </>;
  return <>
    <path d="M19 25 C19 8 61 8 61 25 Z" fill="none" stroke={edge} strokeWidth="1.4" strokeDasharray="3 2" opacity={.75 * (1 - topOpacity)}/>
    <path data-pastry-part="shell" d="M19 34 C19 49 61 49 61 34 Z" fill={shell} stroke={edge} strokeWidth="1.2"/>
    <rect data-pastry-part="filling" x={28 - 7 * press} y="27" width={24 + 14 * press} height="7" rx="3.5" fill="currentColor" opacity={pipe}/>
    <path data-pastry-part="shell" d="M19 27 C19 10 61 10 61 27 Z" fill={shell} stroke={edge} strokeWidth="1.2"
      opacity={topOpacity} style={{ transform: `translateY(${-6 * (1 - press)}px)` }}/>
  </>;
}

export function BoxMacaron({ done, started = false, flavour = 'framboise', small = false, progress = 0, overhead = false, step = false }: {
  done: boolean; started?: boolean; flavour?: Flavour; small?: boolean; progress?: number; overhead?: boolean;
  /** Draws the task as a step of another one. */
  step?: boolean;
}) {
  // Explicit Complete actions animate too; a successful hold has already assembled.
  const previous = useRef({ done, progress });
  const [reward, setReward] = useState<number | null>(null);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = { done, progress };
    if (!done) { setReward(null); return; }
    if (from.done || from.progress >= .90 || prefersReducedMotion()) return;
    // Carries on from wherever a hold got to.
    const start = performance.now() - from.progress * (step ? 700 : 2400);
    let frame = 0;
    setReward(from.progress);
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / (step ? 700 : 2400));
      setReward(p === 1 ? null : p);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  // Track the live hold independently of the completion effect.
  useLayoutEffect(() => { previous.current.progress = progress; }, [progress]);
  if (reward !== null && done) { done = false; progress = reward; }
  const pipe = started || done ? 1 : Math.min(1, progress * 3);
  const press = done ? 1 : Math.max(0, (progress - .34) / .66);
  const shell = 'var(--macaron-shell-'+flavour+')';
  // A ruffled, baked foot is deeper than the cookie, but still noticeably
  // different from the jam/ganache. Use the actual brand shell color.
  const foot = 'color-mix(in srgb, '+shell+' 73%, currentColor)';
  // The same curve morphs from mound to capsule as the top foot descends.
  const topOpacity = done ? 1 : Math.min(1, Math.max(0, (progress - .2) / .24));
  return <svg viewBox={overhead ? "0 0 80 80" : "0 -8 80 64"} data-view={overhead ? "top" : "side"} aria-hidden="true" className={`${small ? 'w-12' : overhead ? 'w-full' : 'w-full max-w-28'} shrink-0 ${flavourTones[flavour]}`}>
    {step ? <StepPastry shell={shell} edge={foot} overhead={overhead} pipe={pipe} press={press} topOpacity={topOpacity}/> : overhead ? <>
      <circle cx="40" cy="40" r="35" fill="currentColor" fillOpacity=".06" stroke="currentColor" strokeOpacity=".5" strokeDasharray={done ? undefined : "3 2"}/>
      <circle data-pastry-part="shell" cx="40" cy="40" r="30" fill={shell} stroke={foot} strokeWidth="1.6"/>
      {!done && (started || progress > 0) && <circle data-pastry-part="filling" cx="40" cy="40" r={10 + 20 * press} fill="currentColor"/>}
      {(done || topOpacity > 0) && <g opacity={topOpacity}><circle data-pastry-part="filling" cx="40" cy="40" r="34" fill="currentColor"/><circle data-pastry-part="foot" cx="40" cy="40" r="32" fill={foot}/><circle data-pastry-part="shell" cx="40" cy="40" r="29.5" fill={shell}/><path d="M17 29 Q24 15 39 15" fill="none" stroke="var(--color-surface)" strokeOpacity=".65" strokeWidth="2" strokeLinecap="round"/></g>}
    </> : <>
      <rect data-pastry-part="tile" x="1" y="1" width="78" height="54" rx="12" fill="currentColor" opacity=".035"/>
      {!done && <g stroke="currentColor" strokeWidth="1.35" opacity={.52 * (1 - topOpacity)} fill="none" strokeDasharray="3 2">
        <path d={top}/><rect x="5" y="17" width="70" height="6" rx="3"/>
        {!started && <rect x="9" y="23" width="62" height="10" rx="5" opacity=".6"/>}
      </g>}
      <path data-pastry-part="shell" d={bottom} fill={shell} stroke={foot} strokeWidth="1"/>
      <rect data-pastry-part="foot" x="5" y="33" width="70" height="6" rx="3" fill={foot}/>
      <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity=".55">{ticks(33)}</g>
      <g style={{ transformOrigin: '40px 33px', transform: 'scale(' + pipe + ')' }} opacity={pipe}>
        <path data-pastry-part="filling" d={fillingPath(press)} fill="currentColor"/>
        <path d="M27 25 Q40 17 52 25" stroke="var(--color-surface)" strokeOpacity={.32 * (1 - press)} strokeLinecap="round" strokeWidth="1.3" fill="none"/>
      </g>
      <g className={progress === 0 ? 'transition-[transform,opacity] duration-200 motion-reduce:transition-none' : undefined} opacity={topOpacity} style={{ transform: `translateY(${-8 * (1 - press)}px)` }}>
        <path data-pastry-part="shell" d={top} fill={shell} stroke={foot} strokeWidth="1"/>
        <rect data-pastry-part="foot" x="5" y="17" width="70" height="6" rx="3" fill={foot}/>
        <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity=".55">{ticks(17)}</g>
      </g>
    </>}
  </svg>;
}
