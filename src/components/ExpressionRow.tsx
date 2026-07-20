import { useState, useRef, useEffect, memo } from 'react';
import { GripVertical, Trash2, AlertCircle } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import MathInput from './MathInput';
import type { ExpressionItem } from '../hooks/useExpressions';
import { GRAPH_COLORS } from '../hooks/useExpressions';

interface ExpressionRowProps {
  expr: ExpressionItem;
  updateExpression: (id: string, latex: string, mathJSON: any) => void;
  deleteExpression: (id: string) => void;
  toggleVisibility: (id: string) => void;
  setColor: (id: string, color: string) => void;
  onEnter: () => void;
  onPlay?: () => void;
  isAnimating?: boolean;
}

const ExpressionRow = memo(({
  expr,
  updateExpression,
  deleteExpression,
  toggleVisibility,
  setColor,
  onEnter,
  onPlay,
  isAnimating
}: ExpressionRowProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: expr.id });
  const [showColorPicker, setShowColorPicker] = useState(false);
  const timerRef = useRef<number | null>(null);
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const hasContent = !!expr.mathjsString && !expr.error;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (colorPickerRef.current && !colorPickerRef.current.contains(event.target as Node)) {
        setShowColorPicker(false);
      }
    }

    if (showColorPicker) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showColorPicker]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className={`flex flex-col p-2 bg-background border rounded-xl shadow-sm transition-all focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/50 ${isDragging ? 'border-primary shadow-lg scale-[1.02]' : 'border-border'}`}>
      <div className="flex items-center gap-2">
        {/* Drag Handle */}
        <button {...attributes} {...listeners} className="text-text-secondary/50 hover:text-text-primary cursor-grab active:cursor-grabbing p-1">
          <GripVertical size={18} />
        </button>

        {/* Color / Visibility Toggle */}
        <div className="relative flex-shrink-0 w-8 h-8 flex items-center justify-center">
          {hasContent && (
            <button
              onPointerDown={() => {
                timerRef.current = window.setTimeout(() => {
                  setShowColorPicker(true);
                  timerRef.current = null;
                }, 400);
              }}
              onPointerUp={() => {
                if (timerRef.current !== null) {
                  window.clearTimeout(timerRef.current);
                  timerRef.current = null;
                  toggleVisibility(expr.id);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                setShowColorPicker(true);
              }}
              className="w-full h-full rounded-full flex items-center justify-center shrink-0 hover:bg-surface-hover transition-colors touch-none select-none"
            >
              <div
                className={`w-5 h-5 rounded-full border-2 transition-all ${expr.visible ? '' : 'bg-transparent border-border border-dashed'}`}
                style={{
                  borderColor: expr.visible ? expr.color : '',
                  backgroundColor: expr.visible ? `${expr.color}30` : ''
                }}
              >
                {expr.visible && (
                  <div className="w-full h-full rounded-full m-auto" style={{ backgroundColor: expr.color, transform: 'scale(0.5)' }}></div>
                )}
              </div>
            </button>
          )}

          {showColorPicker && hasContent && (
            <div ref={colorPickerRef} className="absolute left-0 top-10 z-50 bg-surface border border-border p-3 rounded-xl shadow-xl flex flex-col gap-3 min-w-[140px]">
              <div className="grid grid-cols-3 gap-2">
                {GRAPH_COLORS.map(c => (
                  <button key={c} onClick={() => { setColor(expr.id, c); setShowColorPicker(false); }} className="w-6 h-6 rounded-full border-2 border-transparent hover:scale-110 transition-transform" style={{ backgroundColor: c, borderColor: expr.color === c ? 'var(--color-primary)' : 'transparent' }} />
                ))}
              </div>
              <button onClick={() => { toggleVisibility(expr.id); setShowColorPicker(false); }} className="text-xs font-medium bg-surface-hover py-1.5 rounded-lg hover:text-primary transition-colors">
                {expr.visible ? 'Hide Graph' : 'Show Graph'}
              </button>
            </div>
          )}
        </div>

        {/* Math Input */}
        <div className="flex-1 min-w-0 flex items-center min-h-[40px] py-1 px-2 cursor-text">
          <MathInput
            value={expr.latex}
            onChange={(latex, mathJSON) => updateExpression(expr.id, latex, mathJSON)}
            onEnter={onEnter}
            autoFocus={expr.isNew}
          />
        </div>

        {/* Delete Button */}
        <button
          onClick={() => deleteExpression(expr.id)}
          className="text-text-secondary/50 hover:text-red-400 p-2 rounded-lg hover:bg-surface-hover transition-colors shrink-0"
        >
          <Trash2 size={18} />
        </button>
      </div>

      {/* Inline Errors */}
      {expr.error && (
        <div className="pl-10 mt-1 relative group w-fit cursor-help">
          <AlertCircle size={14} className="text-red-400" />
          <div className="absolute left-6 top-[-4px] hidden group-hover:block bg-surface border border-border p-2 rounded shadow-xl text-xs text-text-primary w-64 whitespace-normal z-50">
            {expr.error}
          </div>
        </div>
      )}

      {/* Matrix Animation Controls */}
      {expr.isMatrix && (
        <div className="flex items-center gap-4 mt-2 pl-12 pr-4 py-2 bg-background/50 rounded-lg animate-in fade-in slide-in-from-top-2 border border-border/50">
          <button
            onClick={onPlay}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shadow-sm ${isAnimating ? 'bg-primary/20 text-primary hover:bg-primary/30' : 'bg-surface border border-border hover:bg-surface-hover text-text-primary'}`}
            title={isAnimating ? "Pause Animation" : "Play Transformation"}
          >
            {isAnimating ? <div className="w-3 h-3 bg-primary rounded-sm" /> : <div className="w-0 h-0 border-t-4 border-t-transparent border-l-6 border-l-current border-b-4 border-b-transparent ml-1" />}
          </button>
          <div className="text-xs font-medium text-text-secondary uppercase tracking-wider flex-1">
            Linear Transformation {isAnimating && <span className="text-primary animate-pulse ml-2">Animating...</span>}
          </div>
        </div>
      )}
    </div>
  );
});

ExpressionRow.displayName = 'ExpressionRow';

export default ExpressionRow;
