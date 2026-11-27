import React, { useEffect, useRef, useState } from 'react';
import { Plus, X, Grid2X2, Sigma, Calculator, Triangle, Sparkles, FileText, AlignLeft } from 'lucide-react';
import '../engine/mathliveSetup';
import { TEMPLATE_OPTIONS, type TemplateOption } from './templateOptions';

interface NewCellPopoverProps {
  onAddMathCell: (initialLatex?: string) => void;
  onAddTextCell: (initialContent?: string) => void;
  onAddPlainCell?: (initialContent?: string) => void;
  dropDirection?: 'down' | 'up';
}

function MathTemplateCard({ tpl, onSelect }: { tpl: TemplateOption; onSelect: () => void }) {
  const mfRef = useRef<any>(null);

  useEffect(() => {
    if (tpl.type === 'math' && tpl.latex) {
      const mf = mfRef.current;
      if (mf) {
        mf.value = tpl.latex;
        mf.readOnly = true;
        if (mf.shadowRoot && !mf.shadowRoot.querySelector('style[data-preview-pointer-style]')) {
          const style = document.createElement('style');
          style.setAttribute('data-preview-pointer-style', 'true');
          style.textContent = `* { pointer-events: none !important; user-select: none !important; }`;
          mf.shadowRoot.appendChild(style);
        }
      }
    }
  }, [tpl]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex flex-col items-start gap-1.5 p-2.5 bg-background hover:bg-primary/10 border border-border/80 hover:border-primary/50 rounded-xl transition-all hover:shadow-md cursor-pointer text-left w-full relative overflow-hidden"
    >
      <div className="flex items-center justify-between w-full pointer-events-none">
        <span className="text-xs font-semibold text-text-primary group-hover:text-primary transition-colors flex items-center gap-1.5">
          {tpl.type === 'text' && <FileText size={13} className="text-purple-400" />}
          {tpl.title}
        </span>
        {tpl.displayOnly && (
          <span
            className="ml-auto mr-1 shrink-0 whitespace-nowrap px-1 py-px rounded text-[8px] font-semibold uppercase tracking-wide text-text-secondary bg-surface-hover border border-border/60"
            title="Shown in the cell, but not evaluated or plotted yet"
          >
            Display only
          </span>
        )}
        <Plus size={13} className="text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>

      <div className="w-full flex items-center justify-center py-2 px-1 bg-surface/70 rounded-lg border border-border/40 pointer-events-none min-h-[42px] overflow-hidden text-xs text-text-secondary">
        {tpl.type !== 'math' ? (
          <span className="font-mono text-[11px] line-clamp-2 text-purple-300 px-1">{tpl.content}</span>
        ) : (
          React.createElement('math-field', {
            ref: mfRef,
            'read-only': true,
            tabIndex: -1,
            'aria-hidden': true,
            style: {
              backgroundColor: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: '14px',
              color: 'inherit',
              cursor: 'pointer',
              pointerEvents: 'none',
              userSelect: 'none'
            }
          })
        )}
      </div>
    </button>
  );
}

export default function NewCellPopover({ onAddMathCell, onAddTextCell, onAddPlainCell, dropDirection = 'down' }: NewCellPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [categoryTab, setCategoryTab] = useState<'text' | 'matrix' | 'calculus' | 'algebra' | 'geometry'>('matrix');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const filtered = TEMPLATE_OPTIONS.filter((t) => t.category === categoryTab);

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Trigger Toolbar */}
      <div className="flex items-center gap-1.5 w-full">
        <button
          type="button"
          onClick={() => onAddMathCell('')}
          title="Add mathematical expression cell (e.g. y = sin(x))"
          className="flex-1 py-2 px-2.5 border border-border bg-surface hover:bg-surface-hover rounded-xl text-text-primary font-medium text-xs flex items-center justify-center gap-1 transition-colors shadow-2xs cursor-pointer"
        >
          <Plus size={15} className="text-primary" />
          <span>Math</span>
        </button>

        <button
          type="button"
          onClick={() => onAddTextCell('')}
          title="Add formatted Markdown note with inline $math$ & block $$math$$ support"
          className="flex-1 py-2 px-2 border border-border bg-surface hover:bg-surface-hover rounded-xl text-text-primary font-medium text-xs flex items-center justify-center gap-1 transition-colors shadow-2xs cursor-pointer"
        >
          <FileText size={15} className="text-purple-400" />
          <span>Markdown</span>
        </button>

        {onAddPlainCell && (
          <button
            type="button"
            onClick={() => onAddPlainCell('')}
            title="Add unformatted plain text note or log"
            className="flex-1 py-2 px-2 border border-border bg-surface hover:bg-surface-hover rounded-xl text-text-primary font-medium text-xs flex items-center justify-center gap-1 transition-colors shadow-2xs cursor-pointer"
          >
            <AlignLeft size={15} className="text-blue-400" />
            <span>Plain Text</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`py-2 px-2.5 border rounded-xl font-medium text-xs flex items-center justify-center gap-1 transition-all shadow-2xs cursor-pointer ${
            isOpen
              ? 'bg-primary text-white border-primary shadow-md'
              : 'bg-surface hover:bg-primary/10 text-primary border-primary/40 hover:border-primary'
          }`}
          title="Browse Mathematical & Text Templates"
        >
          <Sparkles size={14} />
          <span>Templates ▾</span>
        </button>
      </div>

      {/* Popover Flyout Menu */}
      {isOpen && (
        <div className={`absolute left-0 w-full z-50 bg-surface/95 backdrop-blur-md border border-border p-3.5 rounded-2xl shadow-2xl flex flex-col gap-2.5 animate-in fade-in zoom-in-95 ${
          dropDirection === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
        }`}>
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div className="flex items-center gap-1.5 font-bold text-xs text-text-primary">
              <Sparkles size={14} className="text-primary" />
              <span>Insert Structure Template</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 text-text-secondary hover:text-text-primary rounded-lg hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          {/* Category Selector Tabs */}
          <div className="grid grid-cols-5 gap-1 p-1 bg-background/60 rounded-xl border border-border/60">
            <button
              type="button"
              onClick={() => setCategoryTab('text')}
              className={`py-1 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-all ${
                categoryTab === 'text' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <FileText size={12} /> Text
            </button>
            <button
              type="button"
              onClick={() => setCategoryTab('matrix')}
              className={`py-1 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-all ${
                categoryTab === 'matrix' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Grid2X2 size={12} /> Matrix
            </button>
            <button
              type="button"
              onClick={() => setCategoryTab('calculus')}
              className={`py-1 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-all ${
                categoryTab === 'calculus' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Sigma size={12} /> Calculus
            </button>
            <button
              type="button"
              onClick={() => setCategoryTab('algebra')}
              className={`py-1 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-all ${
                categoryTab === 'algebra' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Calculator size={12} /> Algebra
            </button>
            <button
              type="button"
              onClick={() => setCategoryTab('geometry')}
              className={`py-1 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-all ${
                categoryTab === 'geometry' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Triangle size={12} /> Geometry
            </button>
          </div>

          {/* Rendered Structure Templates Grid */}
          <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
            {filtered.map((tpl) => (
              <MathTemplateCard
                key={tpl.id}
                tpl={tpl}
                onSelect={() => {
                  if (tpl.type === 'text') {
                    onAddTextCell(tpl.content);
                  } else if (tpl.type === 'plain' && onAddPlainCell) {
                    onAddPlainCell(tpl.content);
                  } else {
                    onAddMathCell(tpl.latex);
                  }
                  setIsOpen(false);
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

