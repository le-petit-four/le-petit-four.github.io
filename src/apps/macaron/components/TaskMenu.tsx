import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import { usePresence } from '../../../shared/motion/usePresence';

export function TaskMenu({ title, children }: { title: string; children: ReactNode }) {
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
  return <div className="relative shrink-0" ref={root}><button ref={trigger} type="button" aria-label={`More options for ${title}`} aria-expanded={open} className="grid size-9 place-items-center rounded-lg hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary" onClick={() => setOpen(v => !v)}><MoreHorizontal size={20}/></button>
    {presence.mounted && createPortal(<div ref={popup} inert={presence.leaving} style={position} className={`pop pop-from-top fixed z-50 grid min-w-44 max-w-60 gap-1 rounded-xl border border-border bg-surface p-2 text-left text-sm shadow-lg ${presence.leaving ? 'pop-closed' : ''}`} onClick={() => setOpen(false)}>{children}</div>,document.body)}
  </div>;
}
