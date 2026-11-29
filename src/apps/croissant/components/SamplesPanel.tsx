import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { SAMPLES, type Sample } from '../hooks/samples';

interface SamplesPanelProps {
  onChoose: (sample: Sample) => void;
  onClose: () => void;
  /** Closed and playing its exit animation (usePresence): inert. */
  leaving?: boolean;
  /**
   * Cells on the page that a sample would replace. When non-zero, choosing a
   * sample first asks, inside the panel, whether to replace them.
   */
  replaceCount?: number;
}

/**
 * List of whole-page samples, shown above the sidebar's bottom bar. Choosing
 * one replaces the page; the caller decides whether to ask first.
 */
export default function SamplesPanel({ onChoose, onClose, leaving = false, replaceCount = 0 }: SamplesPanelProps) {
  // The sample waiting for "Replace" (only when the page has cells to lose).
  const [pendingId, setPendingId] = useState<string | null>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  // After Cancel, focus goes back to the sample's own button once it is back.
  const refocusIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (pendingId) {
      confirmRef.current?.focus();
      return;
    }
    const id = refocusIdRef.current;
    refocusIdRef.current = null;
    if (id) panelRef.current?.querySelector<HTMLButtonElement>(`button[data-sample="${CSS.escape(id)}"]`)?.focus();
  }, [pendingId]);
  const cancelPending = () => {
    refocusIdRef.current = pendingId;
    setPendingId(null);
  };
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // Focus the first sample on open; close on Escape or a press outside.
  useEffect(() => {
    panelRef.current?.querySelector<HTMLButtonElement>('button[data-sample]')?.focus();
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Element | null;
      if (panelRef.current?.contains(target)) return;
      // The buttons that open the panel toggle it themselves.
      if (target?.closest('[data-samples-toggle]')) return;
      onClose();
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [onClose]);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          // Escape backs out of the question first, then closes the panel.
          if (pendingId) cancelPending();
          else onClose();
        }
      }}
      inert={leaving}
      className={`absolute left-3 right-3 bottom-16 z-40 bg-surface/95 backdrop-blur-md border border-border rounded-2xl shadow-2xl p-2 flex flex-col gap-1 origin-bottom-left ${
        leaving ? 'pop pop-from-bottom pop-closed' : 'pop pop-from-bottom'
      }`}
    >
      <div className="flex items-center justify-between px-2 pt-1 pb-1.5">
        <h2 id={titleId} className="font-serif text-base font-semibold text-text-primary">Samples</h2>
        <button
          type="button"
          aria-label="Close samples"
          onClick={onClose}
          className="p-1 text-text-secondary hover:text-text-primary rounded-lg hover:bg-surface-hover transition-colors cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>
      <p className="px-2 pb-1 text-[11px] text-text-secondary">A sample replaces the cells on this page.</p>
      {SAMPLES.map((sample) =>
        pendingId === sample.id ? (
          <div
            key={sample.id}
            role="group"
            aria-label={`Replace the page with ${sample.title}`}
            className="px-2.5 py-2 rounded-xl bg-primary/10 border border-primary/30 animate-in fade-in duration-150"
          >
            <p className="text-sm text-text-primary">
              Replace {replaceCount === 1 ? 'your cell' : `your ${replaceCount} cells`} with{' '}
              <span className="font-medium">{sample.title}</span>?
            </p>
            <p className="text-xs text-text-secondary">There is no undo yet.</p>
            <div className="flex justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={cancelPending}
                className="px-2.5 py-1 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                ref={confirmRef}
                type="button"
                data-confirm-sample={sample.id}
                onClick={() => onChoose(sample)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-primary text-on-primary hover:bg-primary-hover transition-colors cursor-pointer"
              >
                Replace
              </button>
            </div>
          </div>
        ) : (
          <button
            key={sample.id}
            type="button"
            data-sample={sample.id}
            onClick={() => (replaceCount > 0 ? setPendingId(sample.id) : onChoose(sample))}
            className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-surface-hover focus:bg-surface-hover focus:outline-none cursor-pointer transition-colors"
          >
            <span className="block text-sm font-medium text-text-primary">{sample.title}</span>
            <span className="block text-xs text-text-secondary">{sample.blurb}</span>
          </button>
        ),
      )}
    </div>
  );
}
