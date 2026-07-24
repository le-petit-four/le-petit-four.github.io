import React, { useEffect, useRef, useState } from 'react';
import { Plus, X, Grid2X2, Sigma, Calculator, Triangle, Sparkles } from 'lucide-react';
import 'mathlive';

interface TemplateOption {
  id: string;
  title: string;
  latex: string;
  category: 'matrix' | 'calculus' | 'algebra' | 'geometry';
}

const TEMPLATE_OPTIONS: TemplateOption[] = [
  // Matrices & Linear Algebra
  { id: 'mat-2x2', title: '2×2 Matrix', latex: '\\begin{bmatrix} 0 & -1 \\\\ 1 & 0 \\end{bmatrix}', category: 'matrix' },
  { id: 'vec-2d', title: '2D Vector Field', latex: '\\begin{bmatrix} -y \\\\ x \\end{bmatrix}', category: 'matrix' },
  { id: 'vec-3d', title: '3D Vector', latex: '\\begin{bmatrix} x \\\\ y \\\\ z \\end{bmatrix}', category: 'matrix' },
  { id: 'mat-3x3', title: '3×3 Matrix', latex: '\\begin{bmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{bmatrix}', category: 'matrix' },
  { id: 'det', title: 'Determinant', latex: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}', category: 'matrix' },

  // Calculus & Analysis
  { id: 'def-int', title: 'Definite Integral', latex: '\\int_{0}^{1} x^2 \\, dx', category: 'calculus' },
  { id: 'indef-int', title: 'Indefinite Integral', latex: '\\int \\sin(x) \\, dx', category: 'calculus' },
  { id: 'deriv', title: 'Derivative', latex: '\\frac{d}{dx}\\left(x^3\\right)', category: 'calculus' },
  { id: 'part-deriv', title: 'Partial Derivative', latex: '\\frac{\\partial}{\\partial x}\\left(x^2 + y^2\\right)', category: 'calculus' },
  { id: 'lim', title: 'Limit', latex: '\\lim_{x \\to 0}\\left(\\frac{\\sin(x)}{x}\\right)', category: 'calculus' },
  { id: 'sum', title: 'Summation Series', latex: '\\sum_{n=1}^{10} n^2', category: 'calculus' },

  // Algebra & Functions
  { id: 'quad', title: 'Quadratic Polynomial', latex: 'y = x^2 - 4x + 3', category: 'algebra' },
  { id: 'rat', title: 'Rational Function', latex: 'y = \\frac{x^2 - 1}{x + 2}', category: 'algebra' },
  { id: 'log', title: 'Logarithm', latex: 'y = \\log_2(x)', category: 'algebra' },
  { id: 'exp', title: 'Exponential Bell Curve', latex: 'y = e^{-x^2}', category: 'algebra' },

  // Geometry & Implicit
  { id: 'vec-flow', title: 'Saddle Vector Flow', latex: '\\begin{bmatrix} \\sin(y) \\\\ \\cos(x) \\end{bmatrix}', category: 'geometry' },
  { id: 'circle', title: 'Implicit Circle', latex: 'x^2 + y^2 = 9', category: 'geometry' },
  { id: 'ellipse', title: 'Implicit Ellipse', latex: '\\frac{x^2}{4} + \\frac{y^2}{9} = 1', category: 'geometry' }
];

interface NewCellPopoverProps {
  onSelectTemplate: (latex: string) => void;
}

/**
 * Component rendering a single LaTeX template card with MathLive rendered typeset math.
 */
function MathTemplateCard({ tpl, onSelect }: { tpl: TemplateOption; onSelect: () => void }) {
  const mfRef = useRef<any>(null);

  useEffect(() => {
    const mf = mfRef.current;
    if (mf) {
      mf.value = tpl.latex;
      mf.readOnly = true;

      // Inject shadow root style to ensure math-field children don't capture pointer events
      if (mf.shadowRoot && !mf.shadowRoot.querySelector('style[data-preview-pointer-style]')) {
        const style = document.createElement('style');
        style.setAttribute('data-preview-pointer-style', 'true');
        style.textContent = `
          * {
            pointer-events: none !important;
            user-select: none !important;
          }
        `;
        mf.shadowRoot.appendChild(style);
      }
    }
  }, [tpl.latex]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex flex-col items-start gap-1.5 p-3 bg-background hover:bg-primary/10 border border-border/80 hover:border-primary/50 rounded-xl transition-all hover:shadow-md cursor-pointer text-left w-full relative overflow-hidden"
    >
      <div className="flex items-center justify-between w-full pointer-events-none">
        <span className="text-xs font-semibold text-text-primary group-hover:text-primary transition-colors">
          {tpl.title}
        </span>
        <Plus size={13} className="text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>

      <div className="w-full flex items-center justify-center py-2 px-1 bg-surface/70 rounded-lg border border-border/40 pointer-events-none min-h-[44px]">
        {React.createElement('math-field', {
          ref: mfRef,
          'read-only': true,
          tabIndex: -1,
          'aria-hidden': true,
          style: {
            backgroundColor: 'transparent',
            border: 'none',
            outline: 'none',
            fontSize: '15px',
            color: 'inherit',
            cursor: 'pointer',
            pointerEvents: 'none',
            userSelect: 'none'
          }
        })}
      </div>
    </button>
  );
}

export default function NewCellPopover({ onSelectTemplate }: NewCellPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [categoryTab, setCategoryTab] = useState<'matrix' | 'calculus' | 'algebra' | 'geometry'>('matrix');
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
      {/* Trigger Row */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => addNewBlankCell(onSelectTemplate)}
          className="flex-1 py-3 border border-border bg-surface hover:bg-surface-hover rounded-xl text-text-primary font-medium text-sm flex items-center justify-center gap-2 transition-colors shadow-2xs cursor-pointer"
        >
          <Plus size={18} className="text-primary" />
          <span>Add Blank Cell</span>
        </button>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`py-3 px-4 border rounded-xl font-medium text-sm flex items-center justify-center gap-1.5 transition-all shadow-2xs cursor-pointer ${
            isOpen
              ? 'bg-primary text-white border-primary shadow-md'
              : 'bg-surface hover:bg-primary/10 text-primary border-primary/40 hover:border-primary'
          }`}
          title="Browse Mathematical Structure Templates"
        >
          <Sparkles size={16} />
          <span>Structures</span>
        </button>
      </div>

      {/* Popover Flyout Menu */}
      {isOpen && (
        <div className="absolute bottom-full left-0 mb-2 w-full z-50 bg-surface/95 backdrop-blur-md border border-border p-4 rounded-2xl shadow-2xl flex flex-col gap-3 animate-in fade-in zoom-in-95">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div className="flex items-center gap-2 font-bold text-sm text-text-primary">
              <Sparkles size={16} className="text-primary" />
              <span>Insert Structure Template</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 text-text-secondary hover:text-text-primary rounded-lg hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {/* Category Selector Tabs */}
          <div className="grid grid-cols-4 gap-1 p-1 bg-background/60 rounded-xl border border-border/60">
            <button
              type="button"
              onClick={() => setCategoryTab('matrix')}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                categoryTab === 'matrix' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Grid2X2 size={13} /> Matrices
            </button>
            <button
              type="button"
              onClick={() => setCategoryTab('calculus')}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                categoryTab === 'calculus' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Sigma size={13} /> Calculus
            </button>
            <button
              type="button"
              onClick={() => setCategoryTab('algebra')}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                categoryTab === 'algebra' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Calculator size={13} /> Algebra
            </button>
            <button
              type="button"
              onClick={() => setCategoryTab('geometry')}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                categoryTab === 'geometry' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Triangle size={13} /> Geometry
            </button>
          </div>

          {/* Rendered LaTeX Templates Grid */}
          <div className="grid grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
            {filtered.map((tpl) => (
              <MathTemplateCard
                key={tpl.id}
                tpl={tpl}
                onSelect={() => {
                  onSelectTemplate(tpl.latex);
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

function addNewBlankCell(onSelectTemplate: (latex: string) => void) {
  onSelectTemplate('');
}
