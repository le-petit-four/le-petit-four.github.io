import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Triangle, Layers, Settings, Bug, X, Keyboard } from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';

import WebGLGraphCanvas from '../components/WebGLGraphCanvas';
import { parseExpression } from '../engine/evaluator';
import VisualAST from '../components/VisualAST';
import ExpressionRow from '../components/ExpressionRow';
import { useExpressions } from '../hooks/useExpressions';
import { useVisualSettings } from '../hooks/useVisualSettings';
import VisualSettingsDrawer from '../components/VisualSettingsDrawer';
import ManifoldLogo from '../components/ManifoldLogo';
import NewCellPopover from '../components/NewCellPopover';

export default function ManifoldApp() {
  const [activeTab, setActiveTab] = useState<'algebra' | 'geometry' | 'sets'>('algebra');

  const {
    expressions,
    setExpressions,
    updateExpression,
    deleteExpression,
    toggleVisibility,
    setColor,
    setVectorRenderMode,
    setVectorLengthScale,
    setVectorColorMode,
    setVectorLengthMode,
    setVectorNormalize,
    addNewExpression,
  } = useExpressions();

  const { settings, updateSetting, resetToDefaults } = useVisualSettings();

  const [showInspector, setShowInspector] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'appearance' | 'animation' | 'grid' | 'vectors' | 'performance'>('appearance');
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  const handleOpenSettings = (tab?: 'appearance' | 'animation' | 'grid' | 'vectors' | 'performance') => {
    if (tab) setSettingsTab(tab);
    setIsSettingsOpen(true);
  };

  const [animatingMatrixId, setAnimatingMatrixId] = useState<string | null>(null);

  // Auto-reset matrix animation if active matrix is deleted, hidden, or invalid
  useEffect(() => {
    if (animatingMatrixId) {
      const activeExpr = expressions.find((e) => e.id === animatingMatrixId);
      if (!activeExpr || !activeExpr.visible || !activeExpr.isMatrix || activeExpr.error) {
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

    const handleGeometryChange = () => {
      if (kv) setIsKeyboardOpen(kv.visible);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (kv && kv.visible) {
          kv.hide();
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
    if (over && active.id !== over.id) {
      setExpressions((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('manifold_sidebar_width');
      if (saved) return Math.min(700, Math.max(320, Number(saved)));
    } catch {}
    return 420;
  });

  const isResizingRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem('manifold_sidebar_width', sidebarWidth.toString());
    } catch {}
  }, [sidebarWidth]);

  const handlePointerDownResize = (e: React.PointerEvent) => {
    isResizingRef.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMoveResize = (e: React.PointerEvent) => {
    if (!isResizingRef.current) return;
    const newWidth = Math.min(700, Math.max(320, e.clientX));
    setSidebarWidth(newWidth);
  };

  const handlePointerUpResize = (e: React.PointerEvent) => {
    if (isResizingRef.current) {
      isResizingRef.current = false;
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
    }
  };

  return (
    <div className="flex h-screen w-full bg-background text-text-primary overflow-hidden">
      {/* Sidebar */}
      <aside
        style={{ width: `${sidebarWidth}px` }}
        className="border-r border-border bg-surface flex flex-col z-10 shadow-xl relative shrink-0"
      >
        {/* Resize Splitter Handle */}
        <div
          onPointerDown={handlePointerDownResize}
          onPointerMove={handlePointerMoveResize}
          onPointerUp={handlePointerUpResize}
          onPointerCancel={handlePointerUpResize}
          className="absolute top-0 right-0 w-2 h-full cursor-col-resize hover:bg-primary/40 active:bg-primary z-30 transition-colors"
          title="Drag to resize sidebar"
        />
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border bg-surface/90">
          <Link to="/" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
            <ManifoldLogo
              size={44}
              showText
              textClassName="text-xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-primary via-purple-300 to-accent"
            />
          </Link>
          <span className="text-[11px] uppercase tracking-widest font-semibold px-2.5 py-1 rounded-md bg-primary/10 text-primary border border-primary/20">
            Sandbox
          </span>
        </div>

        <div className="flex border-b border-border p-2 gap-2 bg-background/50 backdrop-blur-sm">
          <button
            onClick={() => setActiveTab('algebra')}
            className={`flex-1 flex flex-col items-center gap-1 p-2 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'algebra' ? 'bg-primary/20 text-primary font-semibold' : 'text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <Calculator size={20} />
            <span className="text-xs font-medium">Algebra</span>
          </button>
          <button
            onClick={() => setActiveTab('geometry')}
            className={`flex-1 flex flex-col items-center gap-1 p-2 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'geometry' ? 'bg-primary/20 text-primary font-semibold' : 'text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <Triangle size={20} />
            <span className="text-xs font-medium">Geometry</span>
          </button>
          <button
            onClick={() => setActiveTab('sets')}
            className={`flex-1 flex flex-col items-center gap-1 p-2 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'sets' ? 'bg-primary/20 text-primary font-semibold' : 'text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <Layers size={20} />
            <span className="text-xs font-medium">Sets</span>
          </button>
        </div>

        {/* Expression List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={expressions} strategy={verticalListSortingStrategy}>
              {expressions.map((expr, i) => (
                <ExpressionRow
                  key={expr.id}
                  expr={expr}
                  updateExpression={updateExpression}
                  deleteExpression={deleteExpression}
                  toggleVisibility={toggleVisibility}
                  setColor={setColor}
                  setVectorRenderMode={setVectorRenderMode}
                  setVectorLengthScale={setVectorLengthScale}
                  setVectorColorMode={setVectorColorMode}
                  setVectorLengthMode={setVectorLengthMode}
                  setVectorNormalize={setVectorNormalize}
                  onEnter={() => addNewExpression(i)}
                  onPlay={() => setAnimatingMatrixId(animatingMatrixId === expr.id ? null : expr.id)}
                  isAnimating={animatingMatrixId === expr.id}
                  settings={settings}
                  updateSetting={updateSetting}
                  onOpenSettings={handleOpenSettings}
                  sidebarWidth={sidebarWidth}
                />
              ))}
            </SortableContext>
          </DndContext>

          {/* New Cell & Structure Template Popover */}
          <div className="mt-4 pt-2 border-t border-border/40">
            <NewCellPopover
              onSelectTemplate={(latex) => addNewExpression(undefined, latex)}
            />
          </div>
        </div>

        {/* Bottom Toolbar */}
        <div className="h-14 border-t border-border flex items-center justify-between px-4 bg-surface shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleOpenSettings()}
              className="text-text-secondary hover:text-text-primary p-2 rounded-lg hover:bg-surface-hover transition-colors"
              title="Visual Options & Settings"
            >
              <Settings size={20} />
            </button>
            <button
              onClick={() => {
                const kv = (window as any).mathVirtualKeyboard;
                if (kv) {
                  if (kv.visible) kv.hide();
                  else kv.show();
                }
              }}
              className="text-text-secondary hover:text-primary p-2 rounded-lg hover:bg-primary/10 transition-colors"
              title="Virtual Math Keyboard"
            >
              <Keyboard size={20} />
            </button>
          </div>

          <button
            onClick={() => setShowInspector(!showInspector)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-colors font-medium text-sm ${
              showInspector
                ? 'bg-primary/20 text-primary ring-1 ring-primary/50'
                : 'bg-surface-hover text-text-primary hover:bg-surface-hover/80'
            }`}
          >
            <Bug size={16} />
            AST Explorer
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <main className="flex-1 relative bg-background flex flex-col min-w-0" ref={containerRef}>
        {/* Canvas Area */}
        <div className={`relative w-full ${showInspector ? 'h-1/2 border-b border-border' : 'h-full'}`}>
          <WebGLGraphCanvas
            expressions={expressions}
            animatingMatrixId={animatingMatrixId}
            settings={settings}
            updateSetting={updateSetting}
            onOpenSettings={handleOpenSettings}
            className="absolute inset-0 cursor-crosshair z-0 w-full h-full"
          />
        </div>

        {/* AST Inspector Split Screen */}
        {showInspector && (
          <div className="h-1/2 w-full z-10 bg-surface border-t border-border overflow-y-auto p-6 flex flex-col gap-8 shadow-inner animate-in fade-in slide-in-from-bottom-8">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-lg flex items-center gap-2">
                <Bug size={18} className="text-primary" />
                Visual Abstract Syntax Tree
              </h2>
              <button onClick={() => setShowInspector(false)} className="p-2 hover:bg-surface-hover rounded-lg">
                <X size={20} />
              </button>
            </div>

            <div className="flex gap-12 overflow-x-auto pb-8 snap-x">
              {expressions.map((expr, i) => (
                <div
                  key={'ast-' + expr.id}
                  className="min-w-fit snap-center flex flex-col gap-4 bg-background p-6 rounded-2xl border border-border shadow-lg"
                >
                  <div className="text-sm font-medium text-text-secondary flex items-center gap-2 border-b border-border pb-4">
                    <span className="bg-primary/20 text-primary px-2 py-0.5 rounded text-xs">Expr {i + 1}</span>
                    <span className="font-mono">{expr.mathjsString || '(empty)'}</span>
                  </div>
                  <div className="flex-1 flex items-center justify-center pt-4">
                    {expr.mathJSON && !expr.error ? (
                      <VisualAST node={parseExpression(expr.mathJSON).node} />
                    ) : (
                      <span className="text-text-secondary/50 text-sm italic">
                        {expr.error || 'Type an expression to see its AST'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Floating Close Keyboard Button */}
      {isKeyboardOpen && (
        <button
          onClick={() => {
            const kv = (window as any).mathVirtualKeyboard;
            if (kv) kv.hide();
          }}
          className="fixed left-4 z-[9999] bg-surface/95 backdrop-blur-md text-text-primary border border-border shadow-2xl rounded-t-xl px-5 py-2 flex items-center justify-center gap-2 font-semibold hover:bg-surface-hover hover:border-primary/50 transition-all animate-in fade-in slide-in-from-bottom-4 cursor-pointer text-sm"
          style={{ bottom: 'var(--keyboard-height, 0px)' }}
          title="Close Virtual Math Keyboard (Esc)"
        >
          <X size={18} className="text-primary shrink-0" />
          <span>Close Keyboard</span>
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
