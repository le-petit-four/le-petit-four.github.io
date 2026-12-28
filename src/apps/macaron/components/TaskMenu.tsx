import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import { usePresence } from '../../../shared/motion/usePresence';
import { useMessages } from '../messages';

export function TaskMenu({ title, children }: { title: string; children: ReactNode }) {
  const m = useMessages();
  const [open, setOpen] = useState(false);
  const [position,setPosition] = useState({top:0,left:0});
  const presence = usePresence(open);
  const root = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>{
    if(!open) return;
    function positionMenu() {
      const anchor=trigger.current?.getBoundingClientRect(), menu=popup.current;
      if(!anchor||!menu) return;
      const height=menu.offsetHeight, width=menu.offsetWidth || 180;
      setPosition({top: Math.max(4, Math.min(window.innerHeight-height-4,anchor.bottom+4)),left:Math.max(4,Math.min(window.innerWidth-width-4,anchor.right-width))});
    }
    positionMenu();
    // The menu is at the end of the page, out of reach of Tab: bring focus to it.
    popup.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
    window.addEventListener('scroll',positionMenu,true);window.addEventListener('resize',positionMenu);
    return()=>{window.removeEventListener('scroll',positionMenu,true);window.removeEventListener('resize',positionMenu);};
  },[open]);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) { if (!root.current?.contains(e.target as Node) && !popup.current?.contains(e.target as Node)) setOpen(false); }
    // Capture phase, so the first Escape closes only this menu: the details
    // panel around it (which React also reaches through the portal) keeps open.
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape, true);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape, true); };
  }, [open]);
  /** Arrow keys and Tab move through the items; Tab past either end goes back to the card. */
  function moveFocus(e: ReactKeyboardEvent<HTMLDivElement>) {
    // Keys pressed here also bubble through React to the panel around the menu's button.
    e.stopPropagation();
    const items = [...popup.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const last = items.length - 1;
    if (e.key === 'Tab') {
      if (e.shiftKey ? at > 0 : at < last) return;
      // Forward, the browser then tabs on from the menu's button; backward, it stays there.
      if (e.shiftKey) e.preventDefault();
      setOpen(false);
      trigger.current?.focus();
      return;
    }
    const to = e.key === 'ArrowDown' ? (at < last ? at + 1 : 0) : e.key === 'ArrowUp' ? (at > 0 ? at - 1 : last)
      : e.key === 'Home' ? 0 : e.key === 'End' ? last : undefined;
    if (to === undefined) return;
    e.preventDefault();
    items[to]?.focus();
  }
  return <div className="relative shrink-0" data-no-drag ref={root}><button ref={trigger} type="button" aria-label={m.task.moreOptions(title)} aria-expanded={open} className="grid size-9 touch:size-11 place-items-center rounded-lg hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary" onClick={() => setOpen(v => !v)}><MoreHorizontal size={20}/></button>
    {presence.mounted && createPortal(<div ref={popup} role="group" aria-label={m.task.options(title)} onKeyDown={moveFocus} onClickCapture={() => trigger.current?.focus({ preventScroll: true })} inert={presence.leaving} style={position} className={`pop pop-from-top fixed z-50 grid touch:[&_button]:min-h-11 min-w-44 max-w-60 gap-1 rounded-xl border border-border bg-surface p-2 text-left text-sm shadow-lg ${presence.leaving ? 'pop-closed' : ''}`} onClick={() => setOpen(false)}>{children}</div>,document.body)}
  </div>;
}
