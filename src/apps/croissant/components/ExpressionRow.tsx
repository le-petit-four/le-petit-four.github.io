import { useState, useRef, useEffect, useLayoutEffect, useCallback, memo } from 'react';
import { GripVertical, Trash2, AlertCircle, Info, Compass, Settings, X, ChevronRight, FileText, AlignLeft } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';

import MathInput from './MathInput';
import TextCellInput from './TextCellInput';
import PlainCellInput from './PlainCellInput';
import type { CellInputHandle } from './cellInputHandle';
import { sortableRowStyle } from './sortableRowStyle';
import { animateCellIn, animateCellOut } from './cellMotion';
import { Sheet } from '../../../shared/ui/Sheet';
import { usePresence } from '../../../shared/motion/usePresence';
import type { CellItem, MathCellItem } from '../hooks/useExpressions';
import { GRAPH_COLORS } from '../hooks/useExpressions';
import type { VisualSettings } from '../hooks/useVisualSettings';
import { MACARONS, resolveVisibleColor } from '../engine/colorUtils';
import type { EngineMessage } from '../engine/engineMessage';
import { describeEngineMessage } from '../messages/engineMessages';

interface ExpressionRowProps {
  expr: CellItem;
  /** Error from the graph canvas (e.g. the GPU shader for this curve failed). */
  renderError?: EngineMessage;
  updateExpression: (id: string, latex: string, mathJSON: any) => void;
  updateTextCell?: (id: string, content: string, mode?: 'raw' | 'preview') => void;
  updatePlainCell?: (id: string, content: string) => void;
  deleteExpression: (id: string) => void;
  toggleVisibility: (id: string) => void;
  setColor: (id: string, color: string) => void;
  setVectorRenderMode?: (id: string, mode: 'single' | 'field') => void;
  setVectorLengthScale?: (id: string, scale: number) => void;
  setVectorColorMode?: (id: string, mode: 'monochrome' | 'magnitude') => void;
  setVectorLengthMode?: (id: string, mode: 'grid-relative' | 'absolute') => void;
  setVectorNormalize?: (id: string, normalize: boolean) => void;
  /** Called with this cell's id; must be referentially stable for `memo` to work. */
  onEnter: (id: string) => void;
  /**
   * Backspace in an empty cell. Returns true if it deleted the cell (the input
   * then consumes the key). Called with this cell's id; must be stable.
   */
  onBackspaceEmpty?: (id: string) => boolean;
  /** Clears this cell's one-shot `focusRequest` once acted on. Must be stable. */
  onFocusRequestHandled?: (id: string) => void;
  onFocusCell?: (id: string) => void;
  onPlay?: (id: string) => void;
  isAnimating?: boolean;
  settings?: VisualSettings;
  updateSetting?: <K extends keyof VisualSettings>(key: K, value: VisualSettings[K]) => void;
  onOpenSettings?: (tab?: 'appearance' | 'animation' | 'grid' | 'vectors' | 'performance') => void;
  sidebarWidth?: number;
  /** The graph is above the cells, not beside them (pageLayout.ts). */
  stacked?: boolean;
  /**
   * The cell has been deleted and this row is closing (useLeavingCells). The
   * row is inert while it closes and calls `onLeft` when it is done.
   */
  isLeaving?: boolean;
  /** Called with this cell's id once a leaving row has closed. Must be stable. */
  onLeft?: (id: string) => void;
  /**
   * Fade the row in after this many ms when it mounts (a loaded sample fills
   * the page top to bottom). Read once, at mount; no height animation.
   */
  enterDelayMs?: number;
}

const ExpressionRow = memo(({
  expr,
  renderError,
  updateExpression,
  updateTextCell,
  updatePlainCell,
  deleteExpression,
  toggleVisibility,
  setColor,
  setVectorRenderMode,
  setVectorLengthScale,
  setVectorColorMode,
  setVectorLengthMode,
  setVectorNormalize,
  onEnter,
  onBackspaceEmpty,
  onFocusRequestHandled,
  onFocusCell,
  onPlay,
  isAnimating,
  settings,
  updateSetting,
  onOpenSettings,
  sidebarWidth = 420,
  stacked = false,
  isLeaving = false,
  onLeft,
  enterDelayMs,
}: ExpressionRowProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: expr.id, disabled: isLeaving });
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showVectorPopover, setShowVectorPopover] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  // A newly created cell grows out of the ghost row (index.css, .cell-enter).
  // Decided once at mount: `isNew` is cleared as soon as the cell takes focus,
  // which is before the animation ends.
  const [isEntering, setIsEntering] = useState(() => !!expr.isNew || enterDelayMs !== undefined);
  const [enterDelay] = useState(enterDelayMs);
  // Viewport position of this row, for the fixed-position vector chevron and
  // popover that sit outside the sidebar's scroll container. null until measured.
  const [rowAnchor, setRowAnchor] = useState<{ top: number; height: number; visible: boolean } | null>(null);

  const rowRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const vectorPopoverRef = useRef<HTMLDivElement>(null);

  // Stable per-cell callbacks so the inputs' listener effects and this
  // component's memo are not invalidated on every parent render.
  const exprId = expr.id;
  const handleEnter = useCallback(() => onEnter(exprId), [onEnter, exprId]);
  const handleBackspaceEmpty = useCallback(
    () => onBackspaceEmpty?.(exprId) ?? false,
    [onBackspaceEmpty, exprId]
  );
  const handleMathChange = useCallback(
    (latex: string, mathJSON: any) => updateExpression(exprId, latex, mathJSON),
    [updateExpression, exprId]
  );
  const handleTextChange = useCallback(
    (newContent: string, newMode?: 'raw' | 'preview') => updateTextCell?.(exprId, newContent, newMode),
    [updateTextCell, exprId]
  );
  const handlePlainChange = useCallback(
    (newContent: string) => updatePlainCell?.(exprId, newContent),
    [updatePlainCell, exprId]
  );

  const isTextCell = expr.type === 'text';
  const isPlainCell = expr.type === 'plain';
  const isNoteCell = isTextCell || isPlainCell;
  const mathExpr = expr.type === 'math' ? (expr as MathCellItem) : null;

  const hasContent = mathExpr ? (!!mathExpr.mathjsString && !mathExpr.error) : false;
  const isRowActive = isHovered || isFocused;
  // Popovers stay mounted briefly after closing, for their exit animation.
  const colorPickerPresence = usePresence(showColorPicker);
  const vectorPopoverPresence = usePresence(showVectorPopover);
  const displayColor = mathExpr ? resolveVisibleColor(mathExpr.color, settings?.theme) : 'var(--color-primary)';

  const updateRowTop = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const rect = row.getBoundingClientRect();
    const bounds = row.closest('.overflow-y-auto')?.getBoundingClientRect();
    // Hide the chevron while its row is scrolled out of the list.
    const visible = !bounds || (rect.top + 12 < bounds.bottom && rect.top + 20 > bounds.top);
    const top = Math.round(rect.top);
    const height = Math.round(rect.height);
    setRowAnchor((prev) => (
      prev && prev.top === top && prev.height === height && prev.visible === visible ? prev : { top, height, visible }
    ));
  }, []);
  const popoverTop = rowAnchor ? Math.max(60, Math.min(window.innerHeight - 320, rowAnchor.top)) : 60;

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

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setShowColorPicker(false);
        setShowVectorPopover(false);
      }
    }

    if (showColorPicker || showVectorPopover) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showColorPicker, showVectorPopover]);

  // One-shot focus request (Backspace deleted the empty cell next to this
  // one). Acted on once per request, then cleared in the store, so later
  // renders never re-focus. If focus has meanwhile moved somewhere other than
  // this row (the user clicked elsewhere), the request is dropped instead.
  const inputRef = useRef<CellInputHandle>(null);
  const focusRequest = expr.focusRequest;
  useEffect(() => {
    if (!focusRequest) return;
    const active = document.activeElement;
    // Focus left in a deleted row that is still closing (inert) is free too.
    const focusIsFree = !active || active === document.body || !!rowRef.current?.contains(active)
      || !!active.closest('[inert]');
    if (focusIsFree) inputRef.current?.focusAt(focusRequest.caret);
    onFocusRequestHandled?.(exprId);
  }, [focusRequest, exprId, onFocusRequestHandled]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  // Keep the vector chevron and popover aligned with the row: measure on
  // mount and whenever the list scrolls, the window resizes, or rows above
  // change size or are added, removed or reordered.
  const isVectorRow = !!mathExpr?.isVector;
  useLayoutEffect(() => {
    if (!isVectorRow) return;
    updateRowTop();
    const container = rowRef.current?.closest('.overflow-y-auto');
    const onLayoutChange = () => updateRowTop();
    window.addEventListener('resize', onLayoutChange);
    if (!container) return () => window.removeEventListener('resize', onLayoutChange);

    container.addEventListener('scroll', onLayoutChange, { passive: true });
    const resizeObserver = new ResizeObserver(onLayoutChange);
    const observeChildren = () => {
      resizeObserver.disconnect();
      Array.from(container.children).forEach((child) => resizeObserver.observe(child));
    };
    observeChildren();
    const mutationObserver = new MutationObserver(() => {
      observeChildren();
      onLayoutChange();
    });
    mutationObserver.observe(container, { childList: true });

    return () => {
      window.removeEventListener('resize', onLayoutChange);
      container.removeEventListener('scroll', onLayoutChange);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [isVectorRow, updateRowTop]);

  // A new row opens from zero height so the rows below it, and the ghost row,
  // slide down to make room (cellMotion.ts). Once, at mount, before paint.
  const opensOnMountRef = useRef(!!expr.isNew);
  useLayoutEffect(() => {
    if (!opensOnMountRef.current) return;
    const animation = animateCellIn(rowRef.current);
    return () => animation?.cancel();
  }, []);

  // A deleted row closes to zero height, then asks to be unmounted. Started
  // once: a later render while it closes must not restart it.
  const exitStartedRef = useRef(false);
  useLayoutEffect(() => {
    if (!isLeaving || exitStartedRef.current) return;
    exitStartedRef.current = true;
    animateCellOut(rowRef.current, () => onLeft?.(exprId));
  }, [isLeaving, onLeft, exprId]);

  const style = sortableRowStyle(
    transform,
    transition,
    isDragging,
    isDragging ? 10 : showVectorPopover || showColorPicker ? 20 : 1,
  );

  const vectorOptions = mathExpr?.isVector && settings && updateSetting ? (
    <>
      {/* Per-Cell Display mode Toggle (Single vs Field) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
            Display mode
          </label>
          <span className="text-[9px] text-text-secondary font-mono">Per-cell</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-background/60 rounded-xl border border-border/60">
          <button
            disabled={!mathExpr.isConstantVector}
            onClick={() => setVectorRenderMode?.(mathExpr.id, 'single')}
            className={`py-1.5 px-2 rounded-lg touch:min-h-11 font-medium transition-all text-center ${
              (mathExpr.vectorRenderMode || (mathExpr.isConstantVector ? 'single' : 'field')) === 'single'
                ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs font-semibold'
                : mathExpr.isConstantVector
                ? 'text-text-secondary hover:text-text-primary'
                : 'opacity-40 cursor-not-allowed text-text-secondary/60'
            }`}
            title={!mathExpr.isConstantVector ? 'Single mode requires a constant vector (free of x, y)' : 'Render singular vector from origin'}
          >
            Single
          </button>
          <button
            onClick={() => setVectorRenderMode?.(mathExpr.id, 'field')}
            className={`py-1.5 px-2 rounded-lg touch:min-h-11 font-medium transition-all text-center ${
              (mathExpr.vectorRenderMode || (mathExpr.isConstantVector ? 'single' : 'field')) === 'field'
                ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs font-semibold'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Field
          </button>
        </div>
        {!mathExpr.isConstantVector && (
          <p className="text-[10px] text-text-secondary mt-1 italic">
            Single mode disabled — vector varies with x or y
          </p>
        )}
      </div>

      {/* Per-Cell Arrow Length Scale Slider */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-1">
            <span className="text-text-secondary font-medium">Length scale</span>
            <span className="text-[9px] text-text-secondary font-mono">(Per-cell)</span>
          </div>
          <span className="font-mono font-semibold text-primary">
            {(mathExpr.vectorLengthScale ?? settings?.vectorLengthScale ?? 0.2).toFixed(2)}x
          </span>
        </div>
        <input
          type="range"
          min="0.05"
          max="1.0"
          step="0.05"
          value={mathExpr.vectorLengthScale ?? settings?.vectorLengthScale ?? 0.2}
          onChange={(e) => setVectorLengthScale?.(mathExpr.id, parseFloat(e.target.value))}
          className="w-full accent-primary cursor-pointer"
        />
      </div>

      {/* Per-Cell Normalization */}
      <div className="flex items-center justify-between py-1 border-t border-border/40 pt-2">
        <div className="flex flex-col">
          <span className="font-semibold text-text-primary">Normalize arrow lengths</span>
          <span className="text-[10px] text-text-secondary">Force equal length arrows</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-label="Normalize arrow lengths"
          aria-checked={mathExpr.vectorNormalize ?? settings?.vectorNormalize ?? false}
          onClick={() => setVectorNormalize?.(mathExpr.id, !(mathExpr.vectorNormalize ?? settings?.vectorNormalize ?? false))}
          className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
            (mathExpr.vectorNormalize ?? settings?.vectorNormalize ?? false) ? 'bg-primary' : 'bg-surface-hover border border-border'
          }`}
        >
          <div
            className={`w-3.5 h-3.5 rounded-full bg-white transition-transform absolute top-0.75 ${
              (mathExpr.vectorNormalize ?? settings?.vectorNormalize ?? false) ? 'translate-x-4.5' : 'translate-x-0.75'
            }`}
          />
        </button>
      </div>

      {/* Per-Cell Arrow Color Mode */}
      <div className="pt-2 border-t border-border/40">
        <div className="flex items-center justify-between mb-1">
          <span className="font-semibold text-text-primary">Color scheme</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-background/60 rounded-xl border border-border/60">
          <button
            onClick={() => setVectorColorMode?.(mathExpr.id, 'monochrome')}
            className={`py-1 px-2 rounded-lg touch:min-h-11 text-[11px] font-medium transition-all ${
              (mathExpr.vectorColorMode ?? settings?.vectorColorMode ?? 'magnitude') === 'monochrome'
                ? 'bg-primary/20 text-primary border border-primary/30 font-semibold'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Monochrome
          </button>
          <button
            onClick={() => setVectorColorMode?.(mathExpr.id, 'magnitude')}
            className={`py-1 px-2 rounded-lg touch:min-h-11 text-[11px] font-medium transition-all ${
              (mathExpr.vectorColorMode ?? settings?.vectorColorMode ?? 'magnitude') === 'magnitude'
                ? 'bg-primary/20 text-primary border border-primary/30 font-semibold'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Magnitude heat
          </button>
        </div>
      </div>

      {/* Per-Cell Length Calculation Mode */}
      <div className="pt-2 border-t border-border/40">
        <div className="flex items-center justify-between mb-1">
          <span className="font-semibold text-text-primary">Scaling context</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-background/60 rounded-xl border border-border/60">
          <button
            onClick={() => setVectorLengthMode?.(mathExpr.id, 'grid-relative')}
            className={`py-1 px-2 rounded-lg touch:min-h-11 text-[11px] font-medium transition-all ${
              (mathExpr.vectorLengthMode ?? settings?.vectorLengthMode ?? 'grid-relative') === 'grid-relative'
                ? 'bg-primary/20 text-primary border border-primary/30 font-semibold'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Grid relative
          </button>
          <button
            onClick={() => setVectorLengthMode?.(mathExpr.id, 'absolute')}
            className={`py-1 px-2 rounded-lg touch:min-h-11 text-[11px] font-medium transition-all ${
              (mathExpr.vectorLengthMode ?? settings?.vectorLengthMode ?? 'grid-relative') === 'absolute'
                ? 'bg-primary/20 text-primary border border-primary/30 font-semibold'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Absolute units
          </button>
        </div>
      </div>

      {onOpenSettings && (
        <button
          onClick={() => {
            setShowVectorPopover(false);
            onOpenSettings('vectors');
          }}
          className="mt-1 w-full py-2 px-3 touch:min-h-11 bg-surface-hover hover:bg-primary/15 hover:text-primary border border-border hover:border-primary/30 rounded-xl font-medium transition-colors flex items-center justify-center gap-1.5 text-text-secondary"
        >
          <Settings size={13} />
          Open all vector preferences →
        </button>
      )}
    </>
  ) : null;

  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        (rowRef as any).current = node;
      }}
      style={enterDelay !== undefined && isEntering ? { ...style, animationDelay: `${enterDelay}ms` } : style}
      data-cell-id={expr.id}
      inert={isLeaving}
      aria-hidden={isLeaving || undefined}
      onMouseEnter={() => {
        updateRowTop();
        setIsHovered(true);
      }}
      onMouseLeave={() => setIsHovered(false)}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setIsEntering(false);
      }}
      onFocusCapture={() => {
        updateRowTop();
        setIsFocused(true);
        if (onFocusCell) onFocusCell(expr.id);
      }}
      onBlurCapture={(e) => {
        if (e.currentTarget && !e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsFocused(false);
        }
      }}
      className={`relative flex flex-col p-2 rounded-xl shadow-sm focus-within:ring-1 focus-within:ring-primary/50 ${
        isNoteCell
          ? 'bg-transparent border border-transparent hover:bg-surface/30 hover:border-border/30 focus-within:bg-background focus-within:border-primary/40'
          : 'bg-background border border-border focus-within:border-primary/50'
      } ${isDragging ? 'border-primary shadow-lg scale-[1.02]' : ''} ${isEntering ? 'cell-enter' : ''} ${isLeaving ? 'cell-exit' : ''}`}
    >
      {/* Drag strip: the row's whole left edge, full height, up to the color
          dot, so a row can be picked up without aiming for the grip dots.
          Pointer only; the grip button below stays the keyboard activator.
          A plain click does nothing (the sensor needs 5 px of movement). */}
      <div
        {...listeners}
        data-drag-strip
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-10 rounded-l-xl cursor-grab active:cursor-grabbing touch-none"
      />
      <div className="flex items-center gap-2">
        {/* Drag Handle. Darkens while the pointer is anywhere on the drag
            strip above, not only on the dots, since the strip drags too. */}
        <button {...attributes} {...listeners} data-drag-handle aria-label="Reorder cell" title="Drag to reorder" className="relative text-text-secondary/50 hover:text-text-primary [[data-drag-strip]:hover~*_&]:text-text-primary transition-colors cursor-grab active:cursor-grabbing p-1 touch-none">
          <GripVertical size={18} />
        </button>

        {/* Color / Visibility Toggle OR Text / Plain Icon */}
        <div className="relative flex-shrink-0 w-8 h-8 touch:w-10 touch:h-11 flex items-center justify-center">
          {expr.type === 'text' ? (
            <div className="w-6 h-6 rounded-md bg-primary/15 text-primary flex items-center justify-center" title="Markdown note ($math$ enabled)">
              <FileText size={14} />
            </div>
          ) : expr.type === 'plain' ? (
            <div className="w-6 h-6 rounded-md bg-myrtille/15 text-myrtille flex items-center justify-center" title="Plain text note">
              <AlignLeft size={14} />
            </div>
          ) : (
            <>
              {hasContent && (
                <button
                  aria-label={expr.visible ? 'Hide graph' : 'Show graph'}
                  title={`Click to ${expr.visible ? 'hide' : 'show'} · hold or right-click for colors`}
                  // The pointer handlers below tell a click from a hold; this is the keyboard's click.
                  onClick={(e) => { if (e.detail === 0) toggleVisibility(expr.id); }}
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
                      borderColor: expr.visible ? displayColor : '',
                      backgroundColor: expr.visible ? `${displayColor}35` : ''
                    }}
                  >
                    {/* The inner dot shrinks away when hidden and grows back when shown. */}
                    <div
                      className="w-full h-full rounded-full m-auto transition-transform duration-150 ease-out"
                      style={{ backgroundColor: displayColor, transform: expr.visible ? 'scale(0.5)' : 'scale(0)' }}
                    ></div>
                  </div>
                </button>
              )}

              {colorPickerPresence.mounted && hasContent && mathExpr && (
                <div
                  ref={colorPickerRef}
                  inert={colorPickerPresence.leaving}
                  className={`absolute left-0 top-10 z-50 bg-surface border border-border p-3 rounded-xl shadow-xl flex flex-col gap-3 w-max min-w-[140px] origin-top-left ${
                    colorPickerPresence.leaving ? 'pop pop-zoom pop-closed' : 'pop pop-zoom'
                  }`}
                >
                  <div className="grid grid-cols-3 gap-2">
                    {GRAPH_COLORS.map(c => {
                      const swatchColor = resolveVisibleColor(c, settings?.theme);
                      const isSelected = mathExpr.color === c;
                      return (
                        <button
                          key={c}
                          onClick={() => { setColor(expr.id, c); setShowColorPicker(false); }}
                          className="w-6 h-6 touch:size-11 rounded-full border-2 hover:scale-110 transition-all shadow-xs"
                          style={{
                            backgroundColor: swatchColor,
                            borderColor: isSelected ? 'var(--color-text-primary)' : 'transparent'
                          }}
                          title={MACARONS.find((m) => m.filling === c)?.name ?? c}
                          aria-label={MACARONS.find((m) => m.filling === c)?.name ?? c}
                        />
                      );
                    })}
                  </div>
                  <button onClick={() => { toggleVisibility(expr.id); setShowColorPicker(false); }} className="text-xs font-medium bg-surface-hover py-1.5 touch:min-h-11 rounded-lg hover:text-primary transition-colors">
                    {expr.visible ? 'Hide graph' : 'Show graph'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Input Area (MathInput, TextCellInput, or PlainCellInput) */}
        <div className="flex-1 min-w-0 flex items-center min-h-[40px] py-1 px-2 cursor-text">
          {expr.type === 'text' ? (
            <TextCellInput
              value={expr.content}
              mode={expr.mode}
              onChange={handleTextChange}
              onEnter={handleEnter}
              onBackspaceEmpty={handleBackspaceEmpty}
              autoFocus={expr.isNew}
              ref={inputRef}
            />
          ) : expr.type === 'plain' ? (
            <PlainCellInput
              value={expr.content}
              onChange={handlePlainChange}
              onEnter={handleEnter}
              onBackspaceEmpty={handleBackspaceEmpty}
              autoFocus={expr.isNew}
              ref={inputRef}
            />
          ) : (
            <MathInput
              value={expr.latex}
              onChange={handleMathChange}
              onEnter={handleEnter}
              onBackspaceEmpty={handleBackspaceEmpty}
              autoFocus={expr.isNew}
              ref={inputRef}
            />
          )}
        </div>

        {vectorOptions && stacked && (
          <button
            type="button"
            aria-label="Vector field options"
            title="Vector field options"
            onClick={() => setShowVectorPopover(true)}
            className="text-text-secondary hover:text-primary p-2 touch:size-11 touch:grid touch:place-items-center rounded-lg hover:bg-surface-hover transition-colors shrink-0 cursor-pointer"
          >
            <Compass size={18} />
          </button>
        )}

        {/* Delete Button */}
        <button
          type="button"
          aria-label="Delete cell"
          title="Delete cell"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            deleteExpression(expr.id);
          }}
          className="text-text-secondary/50 hover:text-framboise p-2 touch:size-11 touch:grid touch:place-items-center rounded-lg hover:bg-surface-hover transition-colors shrink-0 cursor-pointer"
        >
          <Trash2 size={18} />
        </button>
      </div>

      {/* External > Chevron Trigger & Graph-Side Popover (Outside cell, attached to sidebar right border) */}
      {vectorOptions && !stacked && (
        <>
          {/* Hidden while the row is dragged: the drag transform makes the
              row the tag's containing block, which would throw it off. */}
          {!showVectorPopover && !isDragging && rowAnchor?.visible && (
            <button
              aria-label="Vector field options"
              onClick={toggleVectorPopover}
              // Remounted when it switches form, so each form slides out
              // from behind the sidebar edge.
              key={isRowActive ? 'tag-open' : 'tag-closed'}
              // Centered on the row: top is the row's middle, and the tag is
              // pulled up by half its own height.
              style={{ left: `${sidebarWidth + 1}px`, top: `${(rowAnchor?.top ?? 0) + (rowAnchor?.height ?? 0) / 2}px` }}
              /* Its size switches at once between the chevron and the
                 labeled form; only a short slide from the left and the
                 colors animate. Growing it (transition-all) read as a
                 jarring zoom on so small a tag. */
              className={`fixed z-30 -translate-y-1/2 flex items-center justify-center transition-colors cursor-pointer rounded-r-xl border-l-0 animate-in fade-in slide-in-from-left-2 duration-150 ${
                isRowActive
                  ? 'px-2.5 py-1 bg-surface/95 text-primary border border-primary/50 shadow-xl gap-1.5 text-xs font-semibold hover:bg-surface'
                  : 'w-5 h-7 bg-surface/90 text-text-secondary hover:text-primary border border-border shadow-md'
              }`}
              title="Vector field options"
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

          {vectorPopoverPresence.mounted && (
            <div
              ref={vectorPopoverRef}
              inert={vectorPopoverPresence.leaving}
              style={{ left: `${sidebarWidth + 10}px`, top: `${popoverTop}px` }}
              className={`fixed z-50 w-72 bg-surface/95 backdrop-blur-md border border-border p-4 rounded-2xl shadow-2xl flex flex-col gap-3.5 origin-top-left text-xs text-text-primary ${
                vectorPopoverPresence.leaving ? 'pop pop-zoom pop-closed' : 'pop pop-zoom'
              }`}
            >
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div className="flex items-center gap-1.5 font-bold text-text-primary">
                  <Compass size={15} className="text-primary" />
                  <span>Cell vector options</span>
                  <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">Per-cell</span>
                </div>
                <button
                  aria-label="Close vector options"
                  onClick={() => setShowVectorPopover(false)}
                  className="p-1 text-text-secondary hover:text-text-primary rounded-md hover:bg-surface-hover transition-colors"
                >
                  <X size={14} />
                </button>
              </div>

              {vectorOptions}
            </div>
          )}
        </>
      )}

      {/* Stacked, nothing is beside the list to hold a popover. */}
      {vectorOptions && stacked && (
        <Sheet open={showVectorPopover} title="Cell vector options" closeLabel="Close vector options" onClose={() => setShowVectorPopover(false)}>
          <div className="flex flex-col gap-3.5 text-xs">{vectorOptions}</div>
        </Sheet>
      )}

      {/* Inline Errors */}
      {/* Notes under the row fade in once, when they first appear
          (row-note-enter); a message that changes while typing does not
          animate again. */}
      {mathExpr && !mathExpr.error && mathExpr.displayOnly && (
        <div className="row-note-enter flex items-center gap-1.5 mt-1.5 pl-10 text-xs text-text-secondary">
          <Info size={14} className="shrink-0" />
          <span className="truncate" title={describeEngineMessage(mathExpr.displayOnly)}>{describeEngineMessage(mathExpr.displayOnly)}</span>
        </div>
      )}

      {mathExpr && !mathExpr.error && renderError && (
        // A warning: a Citron tint under normal text (docs/brand.md), as Citron text is too faint on light themes.
        <div className="row-note-enter mt-1.5 ml-10 flex w-fit max-w-[calc(100%-2.5rem)] items-center gap-1.5 rounded-md border border-citron/40 bg-citron/15 px-1.5 py-0.5 text-xs text-text-primary">
          <AlertCircle size={14} className="shrink-0" />
          <span className="truncate" title={describeEngineMessage(renderError)}>{describeEngineMessage(renderError)}</span>
        </div>
      )}

      {mathExpr && mathExpr.error && (
        <div className="row-note-enter flex items-center gap-1.5 mt-1.5 pl-10 text-xs text-framboise font-medium">
          <AlertCircle size={14} className="shrink-0 text-framboise" />
          <span className="truncate" title={describeEngineMessage(mathExpr.error)}>{describeEngineMessage(mathExpr.error)}</span>
        </div>
      )}

      {/* Matrix Animation Controls */}
      {mathExpr && mathExpr.isMatrix && (
        <div className="flex items-center gap-3 mt-2 pl-10 pr-3 py-2 bg-background/50 rounded-lg animate-in fade-in slide-in-from-top-2 border border-border/50">
          <button
            onClick={() => onPlay?.(expr.id)}
            className={`w-7 h-7 touch:size-11 rounded-full flex items-center justify-center transition-colors shadow-sm ${isAnimating ? 'bg-primary/20 text-primary hover:bg-primary/30' : 'bg-surface border border-border hover:bg-surface-hover text-text-primary'}`}
            title={isAnimating ? "Pause animation" : "Play transformation"}
          >
            {isAnimating ? <div className="w-2.5 h-2.5 bg-primary rounded-sm" /> : <div className="w-0 h-0 border-t-4 border-t-transparent border-l-6 border-l-current border-b-4 border-b-transparent ml-0.5" />}
          </button>
          <div className="text-xs font-medium text-text-secondary uppercase tracking-wider flex-1">
            Linear transformation {isAnimating && <span className="text-primary animate-pulse ml-2">Animating…</span>}
          </div>
          {onOpenSettings && (
            <button
              onClick={() => onOpenSettings('animation')}
              className="text-text-secondary/70 hover:text-primary p-1 touch:size-11 touch:grid touch:place-items-center rounded-md hover:bg-surface-hover transition-colors"
              title="Animation settings"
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
