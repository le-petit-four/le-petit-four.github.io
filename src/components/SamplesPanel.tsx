import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { SAMPLES, type Sample } from '../hooks/samples';

interface SamplesPanelProps {
  onChoose: (sample: Sample) => void;
  onClose: () => void;
}

/**
 * List of whole-page samples, shown above the sidebar's bottom bar. Choosing
 * one replaces the page; the caller decides whether to ask first.
 */
export default function SamplesPanel({ onChoose, onClose }: SamplesPanelProps) {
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
          onClose();
        }
      }}
      className="absolute left-3 right-3 bottom-16 z-40 bg-surface/95 backdrop-blur-md border border-border rounded-2xl shadow-2xl p-2 flex flex-col gap-1 animate-in fade-in slide-in-from-bottom-2"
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
      {SAMPLES.map((sample) => (
        <button
          key={sample.id}
          type="button"
          data-sample={sample.id}
          onClick={() => onChoose(sample)}
          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-surface-hover focus:bg-surface-hover focus:outline-none cursor-pointer transition-colors"
        >
          <span className="block text-sm font-medium text-text-primary">{sample.title}</span>
          <span className="block text-xs text-text-secondary">{sample.blurb}</span>
        </button>
      ))}
    </div>
  );
}
