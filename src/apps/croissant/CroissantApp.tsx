import { useState, useRef, useEffect, useCallback, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Calculator, Triangle, Layers, Settings, Bug, X, Keyboard, Plus, BookOpen } from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';

import WebGLGraphCanvas from './components/WebGLGraphCanvas';
import ASTExplorerPanel from './components/ASTExplorerPanel';
import ExpressionRow from './components/ExpressionRow';
import { settleDroppedRow } from './components/sortableRowStyle';
import { useExpressions, cellsFromSpecs, isPageEmpty } from './hooks/useExpressions';
import { useLeavingCells } from './hooks/useLeavingCells';
import { closeTabBottom, followPointer, pageLayout } from './components/pageLayout';
import { useWindowWidth } from './hooks/useWindowWidth';
import { usePresence } from '../../shared/motion/usePresence';
import { switchView, canCrossFadeViews, isBaseView, viewSwitchDirection, type MainViewState } from './components/viewSwitch';
import type { Sample } from './hooks/samples';
import SamplesPanel from './components/SamplesPanel';
import { useVisualSettings } from './hooks/useVisualSettings';
import VisualSettingsDrawer from './components/VisualSettingsDrawer';
import CroissantLogo from '../../shared/logos/CroissantLogo';
import NewCellPopover from './components/NewCellPopover';
import AlgebraSandbox from './components/AlgebraSandbox';
import type { EngineMessage } from './engine/engineMessage';
import { AppBrand, HEADER_MARK, headerRow } from '../../shared/ui/AppBrand';
import { isImeKey } from '../../shared/ime';

/** Top padding of MathLive's keyboard frame (`.MLK__backdrop`), outside its reported height. */
function keyboardFrameTopInset(): number {
  const frame = document.querySelector('.MLK__backdrop');
  return frame ? parseFloat(getComputedStyle(frame).paddingTop) || 0 : 0;
}

/** A drag on a resize handle would otherwise select the text it passes over. */
const keepSelection = (e: MouseEvent) => e.preventDefault();

/** Delay between rows as a loaded sample fills the page (capped at 8 rows). */
const SAMPLE_STAGGER_MS = 35;

export default function CroissantApp() {
  const [mainView, setMainView] = useState<'graph' | 'sandbox'>('graph');

  const {
    expressions,
    setExpressions,
    updateExpression,
    updateTextCell,
    updatePlainCell,
    deleteExpression,
    deleteEmptyCellAndFocusNeighbor,
    clearFocusRequest,
    toggleVisibility,
    setColor,
    setVectorRenderMode,
    setVectorLengthScale,
    setVectorColorMode,
    setVectorLengthMode,
    setVectorNormalize,
    addNewExpression,
    addNewExpressionAfterId,
    markCellSeen,
  } = useExpressions();

  // Deleted rows stay on screen while they close (ExpressionRow, cellMotion).
  const { shown: shownCells, markLeaving, finishLeaving } = useLeavingCells(expressions);
  const handleDeleteCell = useCallback((id: string) => {
    markLeaving(id);
    deleteExpression(id);
  }, [markLeaving, deleteExpression]);
  const handleBackspaceEmpty = useCallback((id: string): boolean => {
    const deleted = deleteEmptyCellAndFocusNeighbor(id);
    if (deleted) markLeaving(id);
    return deleted;
  }, [markLeaving, deleteEmptyCellAndFocusNeighbor]);

  const [samplesOpen, setSamplesOpen] = useState(false);
  const closeSamples = useCallback(() => setSamplesOpen(false), []);
  const samplesPresence = usePresence(samplesOpen);
  const pageEmpty = isPageEmpty(expressions);
  // A loaded sample fills the page top to bottom: each row's entrance is
  // delayed a little more than the one above (ExpressionRow, enterDelayMs).
  const [sampleStagger, setSampleStagger] = useState<ReadonlyMap<string, number>>(() => new Map());
  // The Samples panel asks before replacing a page that has content.
  const loadSample = (sample: Sample) => {
    const cells = cellsFromSpecs(sample.cells);
    setSampleStagger(new Map(cells.map((cell, i) => [cell.id, Math.min(i, 8) * SAMPLE_STAGGER_MS])));
    setExpressions(cells);
    setFocusedCellId(null);
    setSamplesOpen(false);
  };

  const { settings, updateSetting, resetToDefaults } = useVisualSettings();

  const [showInspector, setShowInspector] = useState(false);
  const [astLayoutMode, setAstLayoutMode] = useState<'full' | 'split'>('full');
  const [astSplitHeight, setAstSplitHeight] = useState<number>(50); // percentage

  // Switching the main area (graph, inspector, Algebra CAS) cross-fades the
  // views (switchView). Where that is not available the new view fades in on
  // its own (view-enter), but not on first load.
  const viewKey = mainView === 'sandbox' ? 'sandbox' : showInspector ? `ast-${astLayoutMode}` : 'graph';
  const [prevViewKey, setPrevViewKey] = useState(viewKey);
  const [viewSwitched, setViewSwitched] = useState(false);
  if (prevViewKey !== viewKey) {
    setPrevViewKey(viewKey);
    setViewSwitched(true);
  }
  const mainViewState: MainViewState = { mainView, showInspector, astLayoutMode };
  // The graph is the base page and never animates in; only pages laid over
  // it do.
  const viewEnter = viewSwitched && !canCrossFadeViews() && !isBaseView(mainViewState) ? 'view-enter' : '';

  /** Changes what fills the main area, as one layered cross-fade. */
  const goToView = (next: Partial<MainViewState>) => {
    const to = { ...mainViewState, ...next };
    switchView(() => {
      setMainView(to.mainView);
      setShowInspector(to.showInspector);
      setAstLayoutMode(to.astLayoutMode);
    }, viewSwitchDirection(mainViewState, to));
  };

  // The Algebra CAS and the full-screen AST Explorer are pages over the
  // graph; opening one closes the other, so closing whichever is shown
  // returns to the graph. The AST's split layout is part of the graph page,
  // so it is kept while the CAS is shown and is back when the graph returns.
  const toggleAlgebraCas = () => {
    if (mainView === 'sandbox') goToView({ mainView: 'graph' });
    else goToView({ mainView: 'sandbox', showInspector: showInspector && astLayoutMode === 'split' });
  };
  const toggleAstExplorer = () => {
    if (mainView === 'sandbox') goToView({ mainView: 'graph', showInspector: true });
    else goToView({ showInspector: !showInspector });
  };

  const [focusedCellId, setFocusedCellId] = useState<string | null>(null);
  const focusedIndex = focusedCellId ? expressions.findIndex((e) => e.id === focusedCellId) : -1;
  const insertIndex = focusedIndex >= 0 ? focusedIndex : undefined;

  // Last-focused cell: decides where toolbar-created cells are inserted. It is
  // not passed down as a focus prop; focusing is a one-shot request (`isNew`
  // for a created cell, `focusRequest` after Backspace deletes an empty cell).
  const handleCellEnter = useCallback((id: string) => {
    addNewExpressionAfterId(id, '', 'math');
  }, [addNewExpressionAfterId]);

  const handleFocusCell = useCallback((id: string) => {
    setFocusedCellId(id);
    markCellSeen(id);
  }, [markCellSeen]);

  // Per-cell errors reported by the canvas (implicit curves the GPU cannot draw).
  const [renderErrors, setRenderErrors] = useState<Record<string, EngineMessage>>({});
  const handleRenderErrors = useCallback((errors: Record<string, EngineMessage>) => {
    setRenderErrors((prev) => (JSON.stringify(prev) === JSON.stringify(errors) ? prev : errors));
  }, []);

  const handlePlay = useCallback((id: string) => {
    setAnimatingMatrixId((current) => (current === id ? null : id));
  }, []);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'appearance' | 'animation' | 'grid' | 'vectors' | 'performance'>('appearance');
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const keyboardTabPresence = usePresence(isKeyboardOpen);

  const handleOpenSettings = useCallback((tab?: 'appearance' | 'animation' | 'grid' | 'vectors' | 'performance') => {
    if (tab) setSettingsTab(tab);
    setIsSettingsOpen(true);
  }, []);

  const [animatingMatrixId, setAnimatingMatrixId] = useState<string | null>(null);

  // Auto-reset matrix animation if active matrix is deleted, hidden, or invalid
  useEffect(() => {
    if (animatingMatrixId) {
      const activeExpr = expressions.find((e) => e.id === animatingMatrixId);
      if (!activeExpr || !activeExpr.visible || (activeExpr.type === 'math' && (!activeExpr.isMatrix || activeExpr.error))) {
        setAnimatingMatrixId(null);
      }
    }
  }, [expressions, animatingMatrixId]);

  const containerRef = useRef<HTMLDivElement>(null);

  // DnD Sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    const kv = (window as any).mathVirtualKeyboard;

    // The close tab sits on the keyboard's top edge, so it needs the
    // keyboard's height. MathLive reports it only through boundingRect, and
    // that leaves out the frame's 5px top padding, which put the tab inside
    // the keyboard, over its top border. The height is kept
    // while the keyboard closes so the tab can leave from where it was.
    const handleGeometryChange = () => {
      if (!kv) return;
      setIsKeyboardOpen(kv.visible);
      if (!kv.visible) return;
      setKeyboardHeight((kv.boundingRect?.height ?? 0) + keyboardFrameTopInset());
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isImeKey(e)) {
        if (kv && kv.visible) {
          kv.hide();
        } else {
          setIsSettingsOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    if (kv) kv.addEventListener('geometrychange', handleGeometryChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (kv) kv.removeEventListener('geometrychange', handleGeometryChange);
    };
  }, []);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    // Slide the row from where it was let go into its slot. The reorder and
    // dnd-kit's reset commit synchronously in this pointerup, so the next
    // animation frame sees the final layout before it is painted.
    const releasedTop = active.rect.current.translated?.top;
    if (releasedTop != null) {
      const id = String(active.id);
      requestAnimationFrame(() => {
        const row = document.querySelector<HTMLElement>(`[data-cell-id="${CSS.escape(id)}"]`);
        settleDroppedRow(row, releasedTop);
      });
    }
    if (over && active.id !== over.id) {
      setExpressions((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const [preferredSidebar, setPreferredSidebar] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('croissant_sidebar_width')) || 420;
    } catch {
      return 420;
    }
  });
  const { stacked, sidebarWidth } = pageLayout(useWindowWidth(), preferredSidebar);

  const resizeSidebar = (press: ReactPointerEvent) => followPointer(press, (ev) => {
    const width = Math.min(700, Math.max(320, ev.clientX));
    setPreferredSidebar(width);
    try {
      localStorage.setItem('croissant_sidebar_width', String(width));
    } catch {}
  });

  const resizeAst = (press: ReactPointerEvent) => followPointer(press, (ev) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setAstSplitHeight(Math.min(80, Math.max(20, ((rect.bottom - ev.clientY) / rect.height) * 100)));
  });

  // Stacked: the graph's share of the page height, set by the handle under it.
  const [graphShare, setGraphShare] = useState(40);
  const resizeGraph = (press: ReactPointerEvent) => followPointer(press, (ev) => {
    const main = containerRef.current;
    const page = main?.closest<HTMLElement>('[data-page]');
    if (!main || !page) return;
    const share = ((ev.clientY - main.getBoundingClientRect().top) / page.clientHeight) * 100;
    setGraphShare(Math.min(65, Math.max(15, share)));
  });
  // Stacked, there is no room for the cells beside the Algebra CAS or the AST
  // Explorer, so those take the page between the header and the bottom bar.
  const cellsHidden = stacked && (mainView === 'sandbox' || showInspector);
  // Stacked, the page ends where the math keyboard starts, so neither the
  // cell being edited nor the bottom bar is behind it.
  const aboveKeyboard = stacked && isKeyboardOpen;
  useEffect(() => {
    if (!aboveKeyboard || !focusedCellId) return;
    document.querySelector(`[data-cell-id="${CSS.escape(focusedCellId)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [aboveKeyboard, keyboardHeight, focusedCellId]);

  return (
    // Not translated yet, so its text is English whatever language the address names.
    <div
      lang="en-US"
      data-page
      style={aboveKeyboard ? { height: `calc(100dvh - ${keyboardHeight}px)` } : undefined}
      className={`relative flex h-dvh w-full text-text-primary overflow-hidden ${stacked ? 'flex-col bg-surface' : 'bg-background'}`}
    >
      {/* Sidebar. Stacked, it has no box of its own (`contents`): its parts
          and the graph are rows of the page, put in order with `order-*`, so
          turning the phone keeps every cell and the graph mounted. */}
      <aside
        style={{ width: `${sidebarWidth}px` }}
        className={stacked ? 'contents' : 'border-r border-border bg-surface flex flex-col z-10 shadow-xl relative shrink-0'}
      >
        {/* Resize Splitter Handle */}
        {!stacked && (
          <div
            onPointerDown={resizeSidebar}
            onMouseDown={keepSelection}
            className="absolute top-0 right-0 w-2 h-full cursor-col-resize touch-none hover:bg-primary/40 active:bg-primary z-30 transition-colors"
            title="Drag to resize sidebar"
          />
        )}
        {/* Brand Header */}
        <div className={`${headerRow} shrink-0 justify-between px-4 border-b border-border bg-surface/90`}>
          <AppBrand name="Croissant" mark={<CroissantLogo size={HEADER_MARK} />} title="Back to Petit Four" />
          <div className="flex items-center gap-2 shrink-0">
            {/* The badge makes way for the button in a narrow sidebar. */}
            {sidebarWidth >= 380 && (
              <span className="text-[11px] uppercase tracking-widest font-semibold px-2.5 py-1 rounded-md bg-primary/10 text-primary border border-primary/20">
                Sandbox
              </span>
            )}
            <button
              onClick={toggleAlgebraCas}
              className={`whitespace-nowrap text-xs font-semibold px-2.5 py-1 touch:min-h-11 rounded-md transition-colors cursor-pointer border ${
                mainView === 'sandbox'
                  ? 'bg-primary/20 text-primary border-primary/40'
                  : 'bg-surface-hover text-text-secondary hover:text-text-primary border-border/60'
              }`}
            >
              {/* Both labels share one grid cell, so the button keeps the
                  width of the longer one and the badge beside it stays put. */}
              <span className="grid">
                <span className={`col-start-1 row-start-1 ${mainView === 'sandbox' ? 'invisible' : ''}`}>Algebra CAS</span>
                <span className={`col-start-1 row-start-1 ${mainView === 'sandbox' ? '' : 'invisible'}`} aria-hidden={mainView !== 'sandbox'}>
                  Grapher view
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* Left out when stacked: only Algebra is built, and the graph needs the height. */}
        {!stacked && <div className="flex short:hidden border-b border-border p-2 gap-2 bg-background/50 backdrop-blur-sm">
          <button
            type="button"
            aria-current="page"
            className="flex-1 flex flex-col items-center gap-1 p-2 rounded-lg transition-colors cursor-default bg-primary/20 text-primary font-semibold"
          >
            <Calculator size={20} />
            <span className="text-xs font-medium">Algebra</span>
          </button>
          {/* Geometry and Sets workspaces are not built yet: shown, but disabled. */}
          {[
            { label: 'Geometry', Icon: Triangle },
            { label: 'Sets', Icon: Layers },
          ].map(({ label, Icon }) => (
            <button
              key={label}
              type="button"
              disabled
              aria-disabled="true"
              title={`${label} workspace is coming soon`}
              className="relative flex-1 flex flex-col items-center gap-1 p-2 rounded-lg text-text-secondary/50 cursor-not-allowed"
            >
              <Icon size={20} />
              <span className="text-xs font-medium">{label}</span>
              <span className="absolute top-1 right-1 px-1 rounded text-[8px] font-semibold uppercase tracking-wide bg-surface-hover text-text-secondary/80 border border-border/60">
                Soon
              </span>
            </button>
          ))}
        </div>}

        {/* Top Cell Creation Controls */}
        <div className={`p-3 border-b border-border/60 bg-surface/50 shrink-0 ${stacked ? 'order-3' : ''} ${cellsHidden || aboveKeyboard ? 'hidden' : ''}`}>
          <NewCellPopover
            onAddMathCell={(latex) => addNewExpression(insertIndex, latex, 'math')}
            onAddTextCell={(content) => addNewExpression(insertIndex, content, 'text')}
            onAddPlainCell={(content) => addNewExpression(insertIndex, content, 'plain')}
            dropDirection="down"
            stacked={stacked}
          />
        </div>

        {/* Expression list. New cells come from the ghost row below the list
            and from Enter in a cell, not from clicks in the gaps. */}
        <div className={`flex-1 overflow-y-auto p-4 space-y-3 select-none flex-col ${stacked ? 'order-4 min-h-28' : ''} ${cellsHidden ? 'hidden' : 'flex'}`}>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={expressions} strategy={verticalListSortingStrategy}>
              {shownCells.map(({ cell: expr, leaving }) => (
                <ExpressionRow
                  key={expr.id}
                  expr={expr}
                  isLeaving={leaving}
                  onLeft={finishLeaving}
                  enterDelayMs={sampleStagger.get(expr.id)}
                  renderError={renderErrors[expr.id]}
                  updateExpression={updateExpression}
                  updateTextCell={updateTextCell}
                  updatePlainCell={updatePlainCell}
                  deleteExpression={handleDeleteCell}
                  toggleVisibility={toggleVisibility}
                  setColor={setColor}
                  setVectorRenderMode={setVectorRenderMode}
                  setVectorLengthScale={setVectorLengthScale}
                  setVectorColorMode={setVectorColorMode}
                  setVectorLengthMode={setVectorLengthMode}
                  setVectorNormalize={setVectorNormalize}
                  onEnter={handleCellEnter}
                  onBackspaceEmpty={handleBackspaceEmpty}
                  onFocusRequestHandled={clearFocusRequest}
                  onFocusCell={handleFocusCell}
                  onPlay={handlePlay}
                  isAnimating={animatingMatrixId === expr.id}
                  settings={settings}
                  updateSetting={updateSetting}
                  onOpenSettings={handleOpenSettings}
                  sidebarWidth={sidebarWidth}
                  stacked={stacked}
                />
              ))}
            </SortableContext>
          </DndContext>

          {/* Desmos-style ghost row: same box as an empty math row (ExpressionRow:
              p-2 + 1px border around a 40px-tall content line, rounded-xl). */}
          {/* It is not animated itself: rows open and close their height
              (cellMotion.ts), so it glides down and up with the list. */}
          <button
            type="button"
            aria-label="Add expression"
            title="Add expression"
            onClick={() => addNewExpression(undefined, '', 'math')}
            className="group w-full shrink-0 p-2 border border-dashed border-text-secondary/40 hover:border-primary/60 focus-visible:border-primary/60 bg-transparent hover:bg-primary/5 focus-visible:bg-primary/5 rounded-xl text-text-secondary/60 hover:text-primary focus-visible:text-primary transition-colors flex cursor-pointer focus:outline-none"
          >
            <span className="w-full h-10 touch:h-11 flex items-center justify-center" aria-hidden="true">
              <Plus size={18} className="transition-transform group-hover:scale-110" />
            </span>
          </button>

          {pageEmpty && (
            <button
              type="button"
              data-samples-toggle
              onClick={() => setSamplesOpen((open) => !open)}
              className="hint-enter self-center touch:min-h-11 text-xs text-text-secondary hover:text-primary underline underline-offset-4 decoration-border hover:decoration-primary/60 transition-colors cursor-pointer"
            >
              Start from a sample
            </button>
          )}

          {/* Room to scroll the last row clear of the bottom bar. Not clickable. */}
          <div className="shrink-0 min-h-[120px] w-full" aria-hidden="true" />
        </div>

        {/* Bottom Toolbar */}
        <div className={`h-14 border-t border-border flex items-center justify-between px-4 bg-surface shrink-0 ${stacked ? 'order-5' : ''}`}>
          <div className="flex items-center gap-2">
            {/* Toggles: a second click closes the drawer (Escape does too). */}
            <button
              type="button"
              aria-expanded={isSettingsOpen}
              onClick={() => (isSettingsOpen ? setIsSettingsOpen(false) : handleOpenSettings())}
              className={`p-2 touch:size-11 touch:grid touch:place-items-center rounded-lg transition-colors cursor-pointer ${
                isSettingsOpen ? 'bg-primary/15 text-primary' : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'
              }`}
              title="Visual options & settings"
            >
              <Settings size={20} />
            </button>
            <button
              // Keep the caret in the cell, which is what the keyboard types into.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const kv = (window as any).mathVirtualKeyboard;
                if (kv) {
                  if (kv.visible) kv.hide();
                  else kv.show();
                }
              }}
              aria-pressed={isKeyboardOpen}
              className={`p-2 touch:size-11 touch:grid touch:place-items-center rounded-lg transition-colors cursor-pointer ${
                isKeyboardOpen ? 'bg-primary/15 text-primary' : 'text-text-secondary hover:text-primary hover:bg-primary/10'
              }`}
              title="Virtual math keyboard"
            >
              <Keyboard size={20} />
            </button>
            <button
              type="button"
              data-samples-toggle
              aria-expanded={samplesOpen}
              onClick={() => setSamplesOpen((open) => !open)}
              className={`flex items-center justify-center gap-1.5 px-2 py-2 touch:min-h-11 touch:min-w-11 rounded-lg transition-colors text-sm font-medium cursor-pointer ${
                samplesOpen ? 'bg-primary/15 text-primary' : 'text-text-secondary hover:text-primary hover:bg-primary/10'
              }`}
              title="Replace the page with a sample graph"
              aria-label="Samples"
            >
              <BookOpen size={18} />
              {/* Icon only in a narrow sidebar, so the bar keeps one line. */}
              {sidebarWidth >= 370 && <span>Samples</span>}
            </button>
          </div>

          <button
            onClick={toggleAstExplorer}
            aria-pressed={showInspector && mainView === 'graph'}
            className={`shrink-0 whitespace-nowrap flex items-center gap-2 px-3 py-1.5 touch:min-h-11 rounded-lg transition-colors font-medium text-sm cursor-pointer ${
              // A split AST kept behind the CAS is not shown, so not pressed.
              showInspector && mainView === 'graph'
                ? 'bg-primary/20 text-primary ring-1 ring-primary/50'
                : 'bg-surface-hover text-text-primary hover:bg-surface-hover/80'
            }`}
          >
            <Bug size={16} />
            AST Explorer
          </button>
        </div>
        {samplesPresence.mounted && (
          <SamplesPanel
            onChoose={loadSample}
            onClose={closeSamples}
            leaving={samplesPresence.leaving}
            stacked={stacked}
            replaceCount={pageEmpty ? 0 : expressions.length}
          />
        )}
      </aside>

      {/* Main Area */}
      <main
        ref={containerRef}
        style={stacked && !cellsHidden ? { height: `${graphShare}%` } : undefined}
        className={`relative bg-background flex flex-col min-w-0 ${
          stacked ? `order-1 min-h-0 ${cellsHidden ? 'flex-1' : ''}` : 'flex-1'
        }`}
      >
        {mainView === 'sandbox' ? (
          <div className={`w-full h-full overflow-y-auto bg-background ${viewEnter}`}>
            <AlgebraSandbox />
          </div>
        ) : showInspector && astLayoutMode === 'full' ? (
          /* AST Explorer Full Screen Main View (Default) */
          <div className={`w-full h-full z-10 ${viewEnter}`}>
            <ASTExplorerPanel
              expressions={expressions}
              onClose={() => goToView({ showInspector: false })}
              layoutMode={astLayoutMode}
              onToggleLayoutMode={() => goToView({ astLayoutMode: 'split' })}
            />
          </div>
        ) : showInspector && astLayoutMode === 'split' ? (
          /* Split View Mode with Draggable Resizer */
          <div className={`w-full h-full flex flex-col relative overflow-hidden ${viewEnter}`}>
            {/* Top: Canvas Area */}
            <div
              style={{ height: `${100 - astSplitHeight}%` }}
              className="relative w-full overflow-hidden"
            >
              <WebGLGraphCanvas
                expressions={expressions}
                animatingMatrixId={animatingMatrixId}
                settings={settings}
                updateSetting={updateSetting}
                onOpenSettings={handleOpenSettings}
                onRenderErrors={handleRenderErrors}
                className="absolute inset-0 cursor-crosshair z-0 w-full h-full"
              />
            </div>

            {/* Draggable Vertical Splitter Handle */}
            <div
              onPointerDown={resizeAst}
              onMouseDown={keepSelection}
              className="relative touch:before:absolute touch:before:inset-x-0 touch:before:-top-4 touch:before:-bottom-2 touch:before:content-[''] h-2 touch:h-5 shrink-0 touch-none w-full bg-surface-hover hover:bg-primary/40 active:bg-primary cursor-row-resize z-30 transition-colors flex items-center justify-center border-y border-border/80"
              title="Drag up or down to resize AST panel height"
            >
              <div className="w-10 h-0.5 rounded-full bg-border" />
            </div>

            {/* Bottom: AST Panel Area */}
            <div
              style={{ height: `${astSplitHeight}%` }}
              className="w-full z-10 overflow-hidden shadow-inner"
            >
              <ASTExplorerPanel
                expressions={expressions}
                onClose={() => goToView({ showInspector: false })}
                layoutMode={astLayoutMode}
                onToggleLayoutMode={() => goToView({ astLayoutMode: 'full' })}
              />
            </div>
          </div>
        ) : (
          /* Normal Full Canvas View */
          <div className={`relative w-full h-full ${viewEnter}`}>
            <WebGLGraphCanvas
              expressions={expressions}
              animatingMatrixId={animatingMatrixId}
              settings={settings}
              updateSetting={updateSetting}
              onOpenSettings={handleOpenSettings}
              onRenderErrors={handleRenderErrors}
              className="absolute inset-0 cursor-crosshair z-0 w-full h-full"
            />
          </div>
        )}
      </main>
      {stacked && !cellsHidden && (
        <div
          onPointerDown={resizeGraph}
          onMouseDown={keepSelection}
          className="relative z-10 touch:before:absolute touch:before:inset-x-0 touch:before:-top-2 touch:before:-bottom-3 touch:before:content-[''] order-2 h-5 w-full shrink-0 touch-none bg-surface-hover hover:bg-primary/40 active:bg-primary cursor-row-resize transition-colors flex items-center justify-center border-y border-border/80"
          title="Drag up or down to resize the graph"
        >
          <div className="w-10 h-0.5 rounded-full bg-text-secondary/40" />
        </div>
      )}

      {/* Floating On-Screen Keyboard Close Tab (Seamless matching keyboard frame style) */}
      {/* Not when stacked: the bottom bar, with its keyboard button, stays in reach. */}
      {!stacked && keyboardTabPresence.mounted && (
        <button
          // Without this, Safari spends the first tap on leaving the cell.
          onMouseDown={keepSelection}
          onClick={() => {
            const kv = (window as any).mathVirtualKeyboard;
            if (kv) kv.hide();
          }}
          inert={keyboardTabPresence.leaving}
          className={`fixed left-6 z-[9999] bg-surface text-text-primary border-t border-x border-border/80 shadow-[0_-5px_6px_rgb(0_0_0/0.08)] rounded-t-xl px-4 py-1.5 flex items-center justify-center gap-2 font-semibold hover:bg-surface-hover hover:border-primary/50 transition-colors cursor-pointer text-xs ${
            keyboardTabPresence.leaving ? 'pop pop-from-bottom pop-closed' : 'pop pop-from-bottom pop-delay'
          }`}
          style={{ bottom: closeTabBottom(keyboardHeight, window.innerHeight) }}
          title="Close virtual math keyboard (Esc)"
        >
          <X size={15} className="text-primary shrink-0" />
          <span>Close keyboard</span>
          <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-primary/20 text-primary border border-primary/30 ml-1">
            Esc
          </span>
        </button>
      )}

      {/* Visual Settings Drawer */}
      <VisualSettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        updateSetting={updateSetting}
        resetToDefaults={resetToDefaults}
        initialTab={settingsTab}
      />
    </div>
  );
}
