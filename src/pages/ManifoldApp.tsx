import { useState, useRef, useEffect, useCallback } from 'react';
import { Calculator, Triangle, Layers, Settings, Bug, X, Plus, Keyboard } from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';

import { drawGraph } from '../engine/grapher';
import { parseExpression } from '../engine/evaluator';
import VisualAST from '../components/VisualAST';
import ExpressionRow from '../components/ExpressionRow';
import { useExpressions } from '../hooks/useExpressions';


export default function ManifoldApp() {
  const [activeTab, setActiveTab] = useState<'algebra' | 'geometry' | 'sets'>('algebra');

  const {
    expressions,
    setExpressions,
    updateExpression,
    deleteExpression,
    toggleVisibility,
    setColor,
    addNewExpression
  } = useExpressions();

  const [showInspector, setShowInspector] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  const [animatingMatrixId, setAnimatingMatrixId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // DnD Sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    const kv = (window as any).mathVirtualKeyboard;
    if (!kv) return;

    const handleGeometryChange = () => {
      setIsKeyboardOpen(kv.visible);
    };

    kv.addEventListener('geometrychange', handleGeometryChange);
    return () => kv.removeEventListener('geometrychange', handleGeometryChange);
  }, []);

  const redraw = useCallback((animId: string | null = null, progress: number = 0) => {
    if (!canvasRef.current) return;
    drawGraph(
      canvasRef.current,
      // Only graph expressions that are valid (no errors)
      expressions.filter(e => !e.error).map(e => ({ evalString: e.evalString, plotType: e.plotType, color: e.color, visible: e.visible, id: e.id, isMatrix: e.isMatrix })),
      { minX: -10, maxX: 10, minY: -10, maxY: 10 },
      animId,
      progress
    );
  }, [expressions]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resizeObserver = new ResizeObserver(() => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      redraw();
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [showInspector, redraw]); // Re-measure if inspector opens/closes

  useEffect(() => {
    let animationId: number;
    if (animatingMatrixId) {
      // Very simple loop animating from 0 to 1
      const duration = 2000;
      const startTime = performance.now();

      const animate = (time: number) => {
        let p = (time - startTime) / duration;
        if (p > 1) {
          p = 1;
          setAnimatingMatrixId(null);
        }
        redraw(animatingMatrixId, p);
        if (p < 1) animationId = requestAnimationFrame(animate);
      };
      animationId = requestAnimationFrame(animate);
    } else {
      redraw(null, 0);
    }

    return () => cancelAnimationFrame(animationId);
  }, [animatingMatrixId, redraw]);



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

  return (
    <div className="flex h-screen w-full bg-background text-text-primary overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[420px] border-r border-border bg-surface flex flex-col z-10 shadow-xl relative shrink-0">
        <div className="flex border-b border-border p-2 gap-2 bg-background/50 backdrop-blur-sm">
          <button
            onClick={() => setActiveTab('algebra')}
            className={`flex-1 flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${activeTab === 'algebra' ? 'bg-primary/20 text-primary' : 'text-text-secondary hover:bg-surface-hover'}`}
          >
            <Calculator size={20} />
            <span className="text-xs font-medium">Algebra</span>
          </button>
          <button
            onClick={() => setActiveTab('geometry')}
            className={`flex-1 flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${activeTab === 'geometry' ? 'bg-primary/20 text-primary' : 'text-text-secondary hover:bg-surface-hover'}`}
          >
            <Triangle size={20} />
            <span className="text-xs font-medium">Geometry</span>
          </button>
          <button
            onClick={() => setActiveTab('sets')}
            className={`flex-1 flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${activeTab === 'sets' ? 'bg-primary/20 text-primary' : 'text-text-secondary hover:bg-surface-hover'}`}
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
                  onEnter={() => addNewExpression(i)}
                  onPlay={() => setAnimatingMatrixId(animatingMatrixId === expr.id ? null : expr.id)}
                  isAnimating={animatingMatrixId === expr.id}
                />
              ))}
            </SortableContext>
          </DndContext>

          <button
            className="w-full py-3 mt-4 flex items-center justify-center border-2 border-dashed border-border rounded-xl text-text-secondary hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-colors"
            onClick={() => addNewExpression()}
          >
            <Plus size={24} />
          </button>
        </div>

        {/* Bottom Toolbar */}
        <div className="h-14 border-t border-border flex items-center justify-between px-4 bg-surface shrink-0">
          <div className="flex items-center gap-2">
            <button className="text-text-secondary hover:text-text-primary p-2 rounded-lg hover:bg-surface-hover transition-colors">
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
            >
              <Keyboard size={20} />
            </button>
          </div>

          <button
            onClick={() => setShowInspector(!showInspector)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-colors font-medium text-sm ${showInspector ? 'bg-primary/20 text-primary ring-1 ring-primary/50' : 'bg-surface-hover text-text-primary hover:bg-surface-hover/80'}`}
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
          <canvas
            ref={canvasRef}
            className="absolute inset-0 cursor-crosshair z-0"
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
                <div key={'ast-' + expr.id} className="min-w-fit snap-center flex flex-col gap-4 bg-background p-6 rounded-2xl border border-border shadow-lg">
                  <div className="text-sm font-medium text-text-secondary flex items-center gap-2 border-b border-border pb-4">
                    <span className="bg-primary/20 text-primary px-2 py-0.5 rounded text-xs">Expr {i+1}</span>
                    <span className="font-mono">{expr.mathjsString || '(empty)'}</span>
                  </div>
                  <div className="flex-1 flex items-center justify-center pt-4">
                    {expr.mathJSON && !expr.error ? (
                      <VisualAST node={parseExpression(expr.mathJSON).node} />
                    ) : (
                      <span className="text-text-secondary/50 text-sm italic">{expr.error || 'Type an expression to see its AST'}</span>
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
          className="fixed left-4 z-[9999] bg-surface text-text-primary border-t border-l border-r border-border shadow-2xl rounded-t-xl px-6 py-2 flex items-center justify-center gap-2 font-medium hover:bg-surface-hover transition-all animate-in fade-in slide-in-from-bottom-4"
          style={{ bottom: 'var(--keyboard-height, 0px)' }}
        >
          <X size={20} /> Close Keyboard
        </button>
      )}
    </div>
  );
}
