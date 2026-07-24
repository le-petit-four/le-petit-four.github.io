import { useState, useRef, useEffect, memo } from 'react';
import { GripVertical, Trash2, AlertCircle, Compass, Settings, X, Flame, ChevronRight } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import MathInput from './MathInput';
import type { ExpressionItem } from '../hooks/useExpressions';
import { GRAPH_COLORS } from '../hooks/useExpressions';
import type { VisualSettings } from '../hooks/useVisualSettings';

interface ExpressionRowProps {
  expr: ExpressionItem;
  updateExpression: (id: string, latex: string, mathJSON: any) => void;
  deleteExpression: (id: string) => void;
  toggleVisibility: (id: string) => void;
  setColor: (id: string, color: string) => void;
  onEnter: () => void;
  onPlay?: () => void;
  isAnimating?: boolean;
  settings?: VisualSettings;
  updateSetting?: <K extends keyof VisualSettings>(key: K, value: VisualSettings[K]) => void;
  onOpenSettings?: (tab?: 'appearance' | 'animation' | 'grid' | 'vectors' | 'performance') => void;
  sidebarWidth?: number;
}

const ExpressionRow = memo(({
  expr,
  updateExpression,
  deleteExpression,
  toggleVisibility,
  setColor,
  onEnter,
  onPlay,
  isAnimating,
  settings,
  updateSetting,
  onOpenSettings,
  sidebarWidth = 420,
}: ExpressionRowProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: expr.id });
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showVectorPopover, setShowVectorPopover] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [popoverTop, setPopoverTop] = useState(100);

  const rowRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const vectorPopoverRef = useRef<HTMLDivElement>(null);
  const hasContent = !!expr.mathjsString && !expr.error;

  const isRowActive = isHovered || isFocused;

  const updateRowTop = () => {
    if (rowRef.current) {
      const rect = rowRef.current.getBoundingClientRect();
      setPopoverTop(Math.max(60, Math.min(window.innerHeight - 320, rect.top)));
    }
  };

  const toggleVectorPopover = () => {
    updateRowTop();
    setShowVectorPopover(!showVectorPopover);
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (colorPickerRef.current && !colorPickerRef.current.contains(event.target as Node)) {
        setShowColorPicker(false);
      }
      if (vectorPopoverRef.current && !vectorPopoverRef.current.contains(event.target as Node)) {
        setShowVectorPopover(false);
      }
    }

    if (showColorPicker || showVectorPopover) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showColorPicker, showVectorPopover]);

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
    zIndex: isDragging ? 10 : showVectorPopover || showColorPicker ? 20 : 1,
  };

  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        (rowRef as any).current = node;
      }}
      style={style}
      onMouseEnter={() => {
        updateRowTop();
        setIsHovered(true);
      }}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => {
        updateRowTop();
        setIsFocused(true);
      }}
      onBlurCapture={(e) => {
        if (e.currentTarget && !e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsFocused(false);
        }
      }}
      className={`flex flex-col p-2 bg-background border rounded-xl shadow-sm transition-all focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/50 ${
        isDragging ? 'border-primary shadow-lg scale-[1.02]' : 'border-border'
      }`}
    >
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

      {/* External > Chevron Trigger & Graph-Side Popover (Outside cell, attached to sidebar right border) */}
      {expr.isVector && settings && updateSetting && (
        <>
          {!showVectorPopover && (
            <button
              onClick={toggleVectorPopover}
              style={{ left: `${sidebarWidth + 1}px`, top: `${popoverTop + 8}px` }}
              className={`fixed z-30 flex items-center justify-center transition-all cursor-pointer rounded-r-xl border-l-0 ${
                isRowActive
                  ? 'px-2.5 py-1 bg-surface/95 text-primary border border-primary/50 shadow-xl gap-1.5 text-xs font-semibold hover:bg-surface'
                  : 'w-5 h-7 bg-surface/90 text-text-secondary hover:text-primary border border-border shadow-md hover:w-6'
              }`}
              title="Vector Field Options"
            >
              <ChevronRight size={14} className={isRowActive ? 'text-primary font-bold' : 'text-text-secondary'} />
              {isRowActive && (
                <>
                  <Compass size={13} className="text-primary" />
                  <span>Vector</span>
                </>
              )}
            </button>
          )}

          {showVectorPopover && (
            <div
              ref={vectorPopoverRef}
              style={{ left: `${sidebarWidth + 10}px`, top: `${popoverTop}px` }}
              className="fixed z-50 w-72 bg-surface/95 backdrop-blur-md border border-border p-4 rounded-2xl shadow-2xl flex flex-col gap-3.5 animate-in fade-in zoom-in-95 text-xs text-text-primary"
            >
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div className="flex items-center gap-1.5 font-bold text-text-primary">
                  <Compass size={15} className="text-primary" />
                  Vector Field Options
                </div>
                <button
                  onClick={() => setShowVectorPopover(false)}
                  className="p-1 text-text-secondary hover:text-text-primary rounded-md hover:bg-surface-hover transition-colors"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Color Mode Toggle */}
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Color Mapping Mode
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-background/60 rounded-xl border border-border/60">
                  <button
                    onClick={() => updateSetting('vectorColorMode', 'monochrome')}
                    className={`py-1.5 px-2 rounded-lg font-medium transition-all text-center ${
                      settings.vectorColorMode === 'monochrome'
                        ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs font-semibold'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    Expression Color
                  </button>
                  <button
                    onClick={() => updateSetting('vectorColorMode', 'magnitude')}
                    className={`py-1.5 px-2 rounded-lg font-medium transition-all flex items-center justify-center gap-1 ${
                      settings.vectorColorMode === 'magnitude'
                        ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs font-semibold'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <Flame size={12} className="text-amber-400" /> Heatmap
                  </button>
                </div>
              </div>

              {/* Vector Length Scaling Mode */}
              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Length Scaling Mode
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-background/60 rounded-xl border border-border/60">
                  <button
                    onClick={() => updateSetting('vectorLengthMode', 'grid-relative')}
                    className={`py-1.5 px-2 rounded-lg font-medium transition-all text-center ${
                      settings.vectorLengthMode === 'grid-relative'
                        ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs font-semibold'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    Grid Adaptive
                  </button>
                  <button
                    onClick={() => updateSetting('vectorLengthMode', 'absolute')}
                    className={`py-1.5 px-2 rounded-lg font-medium transition-all text-center ${
                      settings.vectorLengthMode === 'absolute'
                        ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs font-semibold'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    Math Absolute
                  </button>
                </div>
              </div>

              {/* Vector Length Scale Slider */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-text-secondary font-medium">Arrow Length Scale</span>
                  <span className="font-mono font-semibold text-primary">{settings.vectorLengthScale.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="2.0"
                  step="0.05"
                  value={settings.vectorLengthScale}
                  onChange={(e) => updateSetting('vectorLengthScale', Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer h-1.5 bg-background/80 rounded-lg"
                />
              </div>

              {/* Sampling Grid Spacing Slider */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-text-secondary font-medium">Sampling Grid Spacing</span>
                  <span className="font-mono font-semibold text-primary">{settings.vectorGridStep.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="1.5"
                  step="0.05"
                  value={settings.vectorGridStep}
                  onChange={(e) => updateSetting('vectorGridStep', Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer h-1.5 bg-background/80 rounded-lg"
                />
              </div>

              {/* Open Full Settings Button */}
              {onOpenSettings && (
                <button
                  onClick={() => {
                    setShowVectorPopover(false);
                    onOpenSettings('vectors');
                  }}
                  className="mt-1 w-full py-2 px-3 bg-surface-hover hover:bg-primary/15 hover:text-primary border border-border hover:border-primary/30 rounded-xl font-medium transition-colors flex items-center justify-center gap-1.5 text-text-secondary"
                >
                  <Settings size={13} />
                  Open All Vector Preferences →
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* Inline Errors */}
      {expr.error && (
        <div className="flex items-center gap-1.5 mt-1.5 pl-10 text-xs text-red-400 font-medium animate-in fade-in">
          <AlertCircle size={14} className="shrink-0 text-red-400" />
          <span className="truncate" title={expr.error}>{expr.error}</span>
        </div>
      )}

      {/* Matrix Animation Controls */}
      {expr.isMatrix && (
        <div className="flex items-center gap-3 mt-2 pl-10 pr-3 py-2 bg-background/50 rounded-lg animate-in fade-in slide-in-from-top-2 border border-border/50">
          <button
            onClick={onPlay}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors shadow-sm ${isAnimating ? 'bg-primary/20 text-primary hover:bg-primary/30' : 'bg-surface border border-border hover:bg-surface-hover text-text-primary'}`}
            title={isAnimating ? "Pause Animation" : "Play Transformation"}
          >
            {isAnimating ? <div className="w-2.5 h-2.5 bg-primary rounded-sm" /> : <div className="w-0 h-0 border-t-4 border-t-transparent border-l-6 border-l-current border-b-4 border-b-transparent ml-0.5" />}
          </button>
          <div className="text-xs font-medium text-text-secondary uppercase tracking-wider flex-1">
            Linear Transformation {isAnimating && <span className="text-primary animate-pulse ml-2">Animating...</span>}
          </div>
          {onOpenSettings && (
            <button
              onClick={() => onOpenSettings('animation')}
              className="text-text-secondary/70 hover:text-primary p-1 rounded-md hover:bg-surface-hover transition-colors"
              title="Animation Settings"
            >
              <Settings size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
});

ExpressionRow.displayName = 'ExpressionRow';

export default ExpressionRow;
