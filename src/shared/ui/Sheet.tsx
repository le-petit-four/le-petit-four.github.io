import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { usePresence } from '../motion/usePresence';

interface SheetProps {
  open: boolean;
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * A panel that rises from the bottom edge, for phones. A modal `<dialog>`: the
 * browser keeps focus inside, makes the page behind inert and gives focus back
 * on closing. Escape, the close button and a tap beside it all call `onClose`.
 */
export function Sheet({ open, ...props }: SheetProps) {
  const { mounted, leaving } = usePresence(open);
  return mounted ? <SheetDialog {...props} leaving={leaving} /> : null;
}

function SheetDialog({ title, closeLabel, onClose, children, leaving }: Omit<SheetProps, 'open'> & { leaving: boolean }) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  // A press that starts inside and ends on the backdrop (selecting text, say)
  // is also a click on the dialog, so a tap must start on the backdrop too.
  const pressedBackdrop = useRef(false);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      inert={leaving}
      onCancel={e => {
        // A file field or a nested dialog inside sends its own cancel here.
        if (e.target !== e.currentTarget) return;
        // Stay open until the exit has run; usePresence unmounts it.
        e.preventDefault();
        onClose();
      }}
      // The page's own Escape shortcuts are for the page, not for a sheet over it.
      onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation(); }}
      onPointerDown={e => { pressedBackdrop.current = e.target === e.currentTarget; }}
      onClick={e => {
        if (e.target === e.currentTarget && pressedBackdrop.current) onClose();
      }}
      className={`sheet fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none max-h-[85dvh] overflow-hidden rounded-t-2xl border-t border-border bg-surface text-text-primary shadow-2xl pop pop-slow pop-from-below ${leaving ? 'pop-closed' : ''}`}
    >
      {/* Fills the dialog, so only the backdrop has the dialog itself as target. */}
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex shrink-0 items-center justify-between gap-2 pl-4 pr-2 pt-2">
          <h2 id={titleId} className="min-w-0 font-serif text-lg font-semibold">{title}</h2>
          <button type="button" aria-label={closeLabel} onClick={onClose}
            className="flex size-11 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4 pt-1">{children}</div>
      </div>
    </dialog>
  );
}
