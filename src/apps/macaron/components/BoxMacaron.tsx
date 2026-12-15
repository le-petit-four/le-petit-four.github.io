import { useLayoutEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../../shared/motion/reducedMotion';
import { fillingPath } from './fillingGeometry';
import { flavourTones } from './flavours';
import type { Flavour } from '../model/day';

const ticks = (y: number) => Array.from({ length: 15 }, (_, i) =>
  <line key={i} x1={11 + i * 4.2} y1={y + 1.8} x2={10 + i * 4.2} y2={y + 4.2}/>);
const top = 'M6 17 C6 0 74 0 74 17 Z';
const bottom = 'M6 39 C6 56 74 56 74 39 Z';

export function BoxMacaron({ done, started = false, flavour = 'framboise', small = false, progress = 0, overhead = false }: {
  done: boolean; started?: boolean; flavour?: Flavour; small?: boolean; progress?: number; overhead?: boolean;
}) {
  // Explicit Complete actions animate too; a successful hold has already assembled.
  const previous = useRef({ done, progress });
  const [reward, setReward] = useState<number | null>(null);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = { done, progress };
    if (!done) { setReward(null); return; }
    if (from.done || from.progress >= .90 || prefersReducedMotion()) return;
    const start = performance.now();
    let frame = 0;
    setReward(0);
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / 2400);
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
  // different from the jam/ganache. Use the actual brand shell colour.
  const foot = 'color-mix(in srgb, '+shell+' 73%, currentColor)';
  // The same curve morphs from mound to capsule as the top foot descends.
  const topOpacity = done ? 1 : Math.min(1, Math.max(0, (progress - .2) / .24));
  return <svg viewBox={overhead ? "0 0 80 80" : "0 -8 80 64"} aria-hidden="true" className={`${small ? 'w-12' : overhead ? 'w-full' : 'w-full max-w-28'} shrink-0 ${flavourTones[flavour]}`}>
    {overhead ? <>
      <circle cx="40" cy="40" r="35" fill="currentColor" fillOpacity=".06" stroke="currentColor" strokeOpacity=".5" strokeDasharray={done ? undefined : "3 2"}/>
      <circle data-pastry-part="shell" cx="40" cy="40" r="30" fill={shell} stroke={foot} strokeWidth="1.6"/>
      {!done && (started || progress > 0) && <circle data-pastry-part="filling" cx="40" cy="40" r={10 + 20 * press} fill="currentColor"/>}
      {(done || topOpacity > 0) && <g opacity={topOpacity}><circle data-pastry-part="filling" cx="40" cy="40" r="34" fill="currentColor"/><circle data-pastry-part="foot" cx="40" cy="40" r="32" fill={foot}/><circle data-pastry-part="shell" cx="40" cy="40" r="29.5" fill={shell}/><path d="M17 29 Q24 15 39 15" fill="none" stroke="var(--color-surface)" strokeOpacity=".65" strokeWidth="2" strokeLinecap="round"/></g>}
    </> : <>
      <rect x="1" y="1" width="78" height="54" rx="12" fill="currentColor" opacity=".035"/>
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
