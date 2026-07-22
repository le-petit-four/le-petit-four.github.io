import { useState, useRef, useEffect } from 'react';
import { Calculator, Triangle, Layers, Settings, Bug, X, Plus, Keyboard } from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';

import WebGLGraphCanvas from '../components/WebGLGraphCanvas';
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
  const [animatingMatrixProgress, setAnimatingMatrixProgress] = useState<number>(0);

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

  useEffect(() => {
    if (!animatingMatrixId) {
      setAnimatingMatrixProgress(0);
      return;
    }

    let animFrameId: number;
    const startTime = performance.now();
    const duration = 1500;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      setAnimatingMatrixProgress(progress);

      if (progress < 1) {
        animFrameId = requestAnimationFrame(tick);
      }
    };

    animFrameId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animFrameId);
    };
  }, [animatingMatrixId]);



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
          <WebGLGraphCanvas
            expressions={expressions}
            animatingMatrixId={animatingMatrixId}
            animatingMatrixProgress={animatingMatrixProgress}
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
