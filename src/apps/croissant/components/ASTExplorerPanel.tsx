import { useState, useRef, useEffect, useMemo } from 'react';
import { flushSync } from 'react-dom';
import { Bug, X, ZoomIn, ZoomOut, Maximize2, Minimize2, Sparkles, Filter, Compass } from 'lucide-react';
import VisualAST from './VisualAST';
import { parseExpression } from '../engine/evaluator';
import type { ExpressionItem, MathCellItem } from '../hooks/useExpressions';
import { describeEngineMessage } from '../messages/engineMessages';
import { isImeKey } from '../../../shared/ime';

interface ASTExplorerPanelProps {
  expressions: ExpressionItem[];
  onClose: () => void;
  layoutMode: 'full' | 'split';
  onToggleLayoutMode: () => void;
}

/** `p-8` around the trees, in px. */
const WORKSPACE_PADDING = 32;

export default function ASTExplorerPanel({
  expressions,
  onClose,
  layoutMode,
  onToggleLayoutMode,
}: ASTExplorerPanelProps) {
  const [selectedExprId, setSelectedExprId] = useState<string>('all');
  const [zoom, setZoom] = useState<number>(1);
  const [treePositions, setTreePositions] = useState<Map<string, { x: number; y: number }>>(new Map());
  const [isAnyTreeDragging, setIsAnyTreeDragging] = useState<boolean>(false);
  const [treeDimensions, setTreeDimensions] = useState<
    Map<
      string,
      {
        width: number;
        height: number;
        minX: number;
        maxX: number;
        minY: number;
        maxY: number;
        nodes: Array<{ path: string; relX: number; relY: number; width: number; height: number }>;
      }
    >
  >(new Map());

  const workspaceRef = useRef<HTMLDivElement>(null);
  const treeDimensionsRef = useRef(treeDimensions);
  treeDimensionsRef.current = treeDimensions;

  // QoL Keyboard Shortcut: Dismiss AST Explorer Panel on Escape keypress
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isImeKey(e)) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleBoundsChange = (
    exprId: string,
    bounds: {
      width: number;
      height: number;
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      shiftX: number;
      shiftY: number;
      nodes: Array<{ path: string; relX: number; relY: number; width: number; height: number }>;
    }
  ) => {
    setTreeDimensions((prev) => {
      const existing = prev.get(exprId);
      if (
        existing &&
        existing.width === bounds.width &&
        existing.height === bounds.height &&
        existing.minX === bounds.minX &&
        existing.maxX === bounds.maxX &&
        existing.minY === bounds.minY &&
        existing.maxY === bounds.maxY &&
        existing.nodes.length === bounds.nodes.length
      ) {
        return prev;
      }
      const next = new Map(prev);
      next.set(exprId, bounds);
      return next;
    });
  };

  const handleTreeMove = (exprId: string, delta: { dx: number; dy: number }) => {
    setTreePositions((prev) => {
      const current = prev.get(exprId) || { x: 80, y: 80 };
      const next = new Map(prev);
      next.set(exprId, {
        x: current.x + delta.dx,
        y: current.y + delta.dy,
      });
      return next;
    });
  };

  const activeExpressions = expressions.filter((expr): expr is MathCellItem => {
    if (expr.type !== 'math') return false;
    if (selectedExprId === 'all') return true;
    return expr.id === selectedExprId;
  });

  // Cross-Tree Node & Tree Repelling Engine (Pushes entire tree positions)
  const resolveTreeOverlaps = () => {
    setTreePositions((prev) => {
      if (activeExpressions.length < 2) return prev;

      const next = new Map(prev);
      const minNodeDistance = 64;
      let totalMoved = false;

      for (let pass = 0; pass < 5; pass++) {
        let passMoved = false;

        for (let i = 0; i < activeExpressions.length; i++) {
          for (let j = i + 1; j < activeExpressions.length; j++) {
            const exprA = activeExpressions[i];
            const exprB = activeExpressions[j];

            const posA = next.get(exprA.id) || { x: i * 460 + 60, y: 60 };
            const posB = next.get(exprB.id) || { x: j * 460 + 60, y: 60 };

            const dimA = treeDimensionsRef.current.get(exprA.id);
            const dimB = treeDimensionsRef.current.get(exprB.id);

            const nodesA = dimA?.nodes || [{ path: '0', relX: 100, relY: 20, width: 100, height: 36 }];
            const nodesB = dimB?.nodes || [{ path: '0', relX: 100, relY: 20, width: 100, height: 36 }];

            let pushX = 0;
            let pushY = 0;
            let overlapCount = 0;

            for (const nA of nodesA) {
              const gAx = posA.x + nA.relX;
              const gAy = posA.y + nA.relY;

              for (const nB of nodesB) {
                const gBx = posB.x + nB.relX;
                const gBy = posB.y + nB.relY;

                const dx = gAx - gBx;
                const dy = gAy - gBy;
                const dist = Math.hypot(dx, dy);

                if (dist < minNodeDistance) {
                  overlapCount++;
                  const overlap = minNodeDistance - (dist || 1);
                  const dirX = dist > 0.1 ? dx / dist : (i < j ? -0.707 : 0.707);
                  const dirY = dist > 0.1 ? dy / dist : (i < j ? -0.707 : 0.707);
                  const force = overlap / 2;

                  pushX += dirX * force;
                  pushY += dirY * force;
                }
              }
            }

            if (overlapCount > 0) {
              passMoved = true;
              totalMoved = true;
              const avgPushX = pushX / overlapCount;
              const avgPushY = pushY / overlapCount;

              next.set(exprA.id, {
                x: posA.x + avgPushX * 0.6,
                y: posA.y + avgPushY * 0.6,
              });
              next.set(exprB.id, {
                x: posB.x - avgPushX * 0.6,
                y: posB.y - avgPushY * 0.6,
              });
            }
          }
        }

        if (!passMoved) break;
      }

      return totalMoved ? next : prev;
    });
  };

  const dashboardBounds = useMemo(() => {
    if (activeExpressions.length === 0) {
      return { left: 40, top: 40, width: '860px', height: '540px', rawLeft: 40, rawTop: 40 };
    }

    const minContentWidth = 860;
    const minContentHeight = 540;
    const padding = 48;

    let globalMinX = Infinity;
    let globalMinY = Infinity;
    let globalMaxX = -Infinity;
    let globalMaxY = -Infinity;

    activeExpressions.forEach((expr, index) => {
      const pos = treePositions.get(expr.id) || { x: index * 460 + 60, y: 60 };
      const dim = treeDimensions.get(expr.id);

      const treeMinX = pos.x + (dim?.minX ?? 0);
      const treeMinY = pos.y + (dim?.minY ?? 0);
      const treeMaxX = pos.x + (dim?.maxX ?? (dim?.width || 420));
      const treeMaxY = pos.y + (dim?.maxY ?? (dim?.height || 280));

      if (treeMinX < globalMinX) globalMinX = treeMinX;
      if (treeMinY < globalMinY) globalMinY = treeMinY;
      if (treeMaxX > globalMaxX) globalMaxX = treeMaxX;
      if (treeMaxY > globalMaxY) globalMaxY = treeMaxY;
    });

    const left = 40;
    const top = 40;
    const right = Math.max(left + minContentWidth, globalMaxX + padding);
    const bottom = Math.max(top + minContentHeight, globalMaxY + padding);

    const width = right - left;
    const height = bottom - top;

    return {
      left,
      top,
      width: `${width}px`,
      height: `${height}px`,
      rawLeft: left,
      rawTop: top,
    };
  }, [activeExpressions, treePositions, treeDimensions]);

  // Auto-compensate tree positions and scroll offset when nodes are dragged past the top/left bounds
  useEffect(() => {
    if (activeExpressions.length === 0) return;

    let globalMinX = Infinity;
    let globalMinY = Infinity;

    activeExpressions.forEach((expr, index) => {
      const pos = treePositions.get(expr.id) || { x: index * 460 + 60, y: 60 };
      const dim = treeDimensions.get(expr.id);

      const treeMinX = pos.x + (dim?.minX ?? 0);
      const treeMinY = pos.y + (dim?.minY ?? 0);

      if (treeMinX < globalMinX) globalMinX = treeMinX;
      if (treeMinY < globalMinY) globalMinY = treeMinY;
    });

    if (!Number.isFinite(globalMinX) || !Number.isFinite(globalMinY)) return;

    const minAllowedX = 40;
    const minAllowedY = 40;

    const deltaX = globalMinX < minAllowedX ? minAllowedX - globalMinX : 0;
    const deltaY = globalMinY < minAllowedY ? minAllowedY - globalMinY : 0;

    if (deltaX > 0 || deltaY > 0) {
      setTreePositions((prev) => {
        const next = new Map(prev);
        activeExpressions.forEach((expr, index) => {
          const current = next.get(expr.id) || { x: index * 460 + 60, y: 60 };
          next.set(expr.id, {
            x: current.x + deltaX,
            y: current.y + deltaY,
          });
        });
        return next;
      });

      if (workspaceRef.current) {
        workspaceRef.current.scrollLeft += deltaX;
        workspaceRef.current.scrollTop += deltaY;
      }
    }
  }, [activeExpressions, treePositions, treeDimensions]);

  const zoomRef = useRef(zoom);
  /** The point of the trees under a place in the panel. The padding does not scale. */
  const pointUnder = (el: HTMLElement, at: { x: number; y: number }) => ({
    x: (el.scrollLeft + at.x - WORKSPACE_PADDING) / zoomRef.current,
    y: (el.scrollTop + at.y - WORKSPACE_PADDING) / zoomRef.current,
  });
  /** Zooms and scrolls so that `point` of the trees is at `at` in the panel. */
  const zoomTo = (el: HTMLElement, nextZoom: number, point: { x: number; y: number }, at: { x: number; y: number }) => {
    // Not rounded: a slow pinch is many steps, each under a hundredth.
    const next = Math.min(1.8, Math.max(0.4, nextZoom));
    zoomRef.current = next;
    // Drawn at once, so the new size and the scroll that goes with it show together.
    flushSync(() => setZoom(next));
    el.scrollLeft = point.x * next + WORKSPACE_PADDING - at.x;
    el.scrollTop = point.y * next + WORKSPACE_PADDING - at.y;
  };
  const applyZoomAtPoint = (zoomMultiplier: number, focus?: { x: number; y: number }) => {
    const el = workspaceRef.current;
    if (!el) return;
    const at = focus ?? { x: el.clientWidth / 2, y: el.clientHeight / 2 };
    zoomTo(el, zoomRef.current * zoomMultiplier, pointUnder(el, at), at);
  };

  const handleZoomIn = () => applyZoomAtPoint(1.15);
  const handleZoomOut = () => applyZoomAtPoint(1 / 1.15);
  const handleResetZoom = () => applyZoomAtPoint(1 / zoomRef.current);

  const handleHomeView = () => {
    zoomRef.current = 1;
    setZoom(1);
    const el = workspaceRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      if (el) {
        el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
        el.scrollTop = 0;
      }
    });
  };

  // Native Non-Passive Wheel & Pinch Zoom Listener for AST Workspace
  useEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;

    const handleNativeWheel = (e: WheelEvent) => {
      // Only intercept trackpad pinch gestures (e.ctrlKey === true) for scale zooming
      if (e.ctrlKey) {
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const zoomFactor = Math.exp(-e.deltaY * 0.003);
        applyZoomAtPoint(zoomFactor, { x: mouseX, y: mouseY });
      }
      // Standard wheel / two-finger trackpad panning is allowed to scroll the container natively!
    };

    // Two fingers on a touch screen; one finger scrolls natively. Touch events,
    // not pointer events, because the browser cancels those once it scrolls.
    // Measured from where the pinch began, not step by step: Safari drops the
    // fraction of each scroll, and the trees would creep away from the fingers.
    let pinch: { gap: number; zoom: number; point: { x: number; y: number } } | null = null;
    const measure = ({ touches: [a, b] }: TouchEvent) => {
      const rect = el.getBoundingClientRect();
      return {
        x: (a.clientX + b.clientX) / 2 - rect.left,
        y: (a.clientY + b.clientY) / 2 - rect.top,
        gap: Math.max(24, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
      };
    };
    const handleTouches = (e: TouchEvent) => {
      if (e.touches.length !== 2) {
        pinch = null;
        return;
      }
      const start = measure(e);
      pinch = { gap: start.gap, zoom: zoomRef.current, point: pointUnder(el, start) };
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const now = measure(e);
      zoomTo(el, pinch.zoom * (now.gap / pinch.gap), pinch.point, now);
    };

    el.addEventListener('wheel', handleNativeWheel, { passive: false });
    el.addEventListener('touchstart', handleTouches, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouches);
    el.addEventListener('touchcancel', handleTouches);
    return () => {
      el.removeEventListener('wheel', handleNativeWheel);
      el.removeEventListener('touchstart', handleTouches);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouches);
      el.removeEventListener('touchcancel', handleTouches);
    };
  }, []);

  return (
    <div className="w-full h-full flex flex-col bg-surface border-t border-border overflow-hidden shadow-2xl relative">
      {/* Top Toolbar */}
      <div className="px-5 py-3 border-b border-border/80 bg-surface-hover/50 flex flex-wrap items-center justify-between gap-4 max-sm:gap-2 max-sm:px-4 max-sm:py-2 shrink-0 z-20">
        {/* Left: Title & Expression Filter Tabs. On phones the title shares a
            row with the buttons, and the tabs scroll sideways under it. */}
        <div className="flex items-center gap-4 flex-wrap min-w-0 max-sm:contents">
          <div className="flex items-center gap-2 sm:pr-3 sm:border-r border-border/60 shrink-0">
            <Bug size={20} className="text-primary animate-pulse" />
            <h2 className="font-serif font-semibold text-base tracking-tight text-text-primary whitespace-nowrap">
              AST Explorer
            </h2>
          </div>

          {/* Filter Tabs */}
          <div className="flex sm:flex-wrap items-center gap-1.5 sm:flex-1 min-w-0 max-h-24 max-sm:order-1 max-sm:w-full overflow-auto max-sm:*:shrink-0 scrollbar-thin scrollbar-thumb-border/40 py-1">
            <button
              onClick={() => setSelectedExprId('all')}
              className={`px-3 py-1 touch:min-h-11 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                selectedExprId === 'all'
                  ? 'bg-primary text-background shadow-md'
                  : 'bg-background/60 text-text-secondary hover:text-text-primary hover:bg-background border border-border/40'
              }`}
            >
              <Filter size={12} />
              All expressions ({expressions.length})
            </button>

            {expressions.map((expr, index) => {
              const isMath = expr.type === 'math';
              const label = isMath ? (expr.mathjsString || expr.latex || `Expr ${index + 1}`) : (expr.content?.slice(0, 20) || 'Text note');
              const isSelected = selectedExprId === expr.id;
              const dotColor = isMath ? expr.color : 'var(--color-primary)';

              return (
                <button
                  key={'tab-' + expr.id}
                  onClick={() => setSelectedExprId(expr.id)}
                  className={`px-3 py-1 touch:min-h-11 rounded-md text-xs font-medium transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap border ${
                    isSelected
                      ? 'bg-primary/20 text-primary border-primary/50 shadow-sm font-semibold'
                      : 'bg-background/60 text-text-secondary border-border/40 hover:bg-background hover:text-text-primary'
                  }`}
                  title={label}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: dotColor }}
                  />
                  <span className="max-w-[200px] truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Viewport Mode Switcher & Close */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Full Screen vs Split view Mode Switcher */}
          <button
            onClick={onToggleLayoutMode}
            className="flex items-center gap-1.5 px-3 py-1.5 touch:min-h-11 rounded-lg text-xs font-medium bg-background/80 hover:bg-surface-hover border border-border/60 text-text-primary transition-colors cursor-pointer"
            title={layoutMode === 'full' ? 'Switch to split view' : 'Switch to full screen view'}
          >
            {layoutMode === 'full' ? (
              <>
                <Minimize2 size={14} className="text-primary" />
                <span>Split view</span>
              </>
            ) : (
              <>
                <Maximize2 size={14} className="text-primary" />
                <span>Full view</span>
              </>
            )}
          </button>

          {/* Close button */}
          <button
            onClick={onClose}
            className="p-1.5 touch:size-11 touch:grid touch:place-items-center text-text-secondary hover:text-text-primary hover:bg-surface-hover rounded-lg transition-colors cursor-pointer"
            title="Close AST Explorer"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Main Workspace Stage */}
      <div
        ref={workspaceRef}
        className="flex-1 overflow-auto touch-pan-x touch-pan-y relative p-8 bg-background/95 bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:24px_24px] bg-fixed"
      >
        <div
          className="inline-block min-w-full min-h-full"
          style={{
            width: zoom > 1 ? `calc(100% * ${zoom})` : '100%',
            height: zoom > 1 ? `calc(100% * ${zoom})` : '100%',
          }}
        >
          <div
            className="origin-top-left min-w-max"
            style={{
              transform: `scale(${zoom})`,
              width: zoom > 1 ? `calc(100% / ${zoom})` : '100%',
            }}
          >
            {activeExpressions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-text-secondary gap-3">
                <Sparkles size={32} className="text-primary/40" />
                <p className="text-sm font-medium">No expressions selected or visible.</p>
                <button
                  onClick={() => setSelectedExprId('all')}
                  className="text-xs text-primary underline hover:text-primary/80 cursor-pointer"
                >
                  Show all expressions
                </button>
              </div>
            ) : (
              <div
                className={`absolute rounded-3xl border-2 border-dashed border-primary/40 bg-surface/40 backdrop-blur-md shadow-2xl ${
                  isAnyTreeDragging ? 'transition-none' : 'transition-[width,height,left,top] duration-150 ease-out'
                }`}
                style={{
                  left: dashboardBounds.left,
                  top: dashboardBounds.top,
                  width: dashboardBounds.width,
                  height: dashboardBounds.height,
                }}
              >
                {activeExpressions.map((expr, index) => {
                  const exprIndex = expressions.findIndex((e) => e.id === expr.id) + 1;
                  const defaultPos = { x: index * 460 + 60, y: 60 };
                  const pos = treePositions.get(expr.id) || defaultPos;
                  const renderLeft = pos.x - dashboardBounds.rawLeft;
                  const renderTop = pos.y - dashboardBounds.rawTop;

                  return (
                    <div
                      key={'ast-tree-' + expr.id}
                      className="absolute"
                      style={{ left: renderLeft, top: renderTop }}
                    >
                      {expr.mathJSON && !expr.error ? (
                        <VisualAST
                          node={parseExpression(expr.mathJSON).node}
                          exprIndex={exprIndex}
                          exprColor={expr.color}
                          mathjsString={expr.mathjsString}
                          zoom={zoom}
                          onDragChange={(isDragging) => setIsAnyTreeDragging(isDragging)}
                          onTreePosChange={(delta) => {
                            handleTreeMove(expr.id, delta);
                            resolveTreeOverlaps();
                          }}
                          onBoundsChange={(bounds) => handleBoundsChange(expr.id, bounds)}
                          onPointerUpAfterDrag={resolveTreeOverlaps}
                        />
                      ) : (
                        <div className="flex items-center justify-center p-6 text-text-secondary/60 text-xs italic bg-surface/60 border rounded-xl shadow-sm">
                          {expr.error ? describeEngineMessage(expr.error) : 'Type a mathematical expression to view its tree structure.'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Bottom-Right Action Controls: Scale & Homing / Center View */}
      <div className="absolute bottom-5 right-5 z-30 flex items-center gap-1.5 p-1.5 rounded-xl bg-surface/90 border border-border/80 shadow-2xl backdrop-blur-md select-none">
        <button
          onClick={handleZoomOut}
          className="p-1.5 touch:size-11 touch:grid touch:place-items-center text-text-secondary hover:text-text-primary hover:bg-surface-hover rounded-lg transition-colors cursor-pointer"
          title="Zoom out (-)"
          aria-label="Zoom out"
        >
          <ZoomOut size={15} />
        </button>
        <button
          onClick={handleResetZoom}
          className="px-2 py-1 touch:min-h-11 font-mono text-xs text-text-secondary hover:text-primary font-medium transition-colors cursor-pointer rounded-md hover:bg-primary/10"
          title="Reset zoom (100%)"
          aria-label="Reset zoom to 100%"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          onClick={handleZoomIn}
          className="p-1.5 touch:size-11 touch:grid touch:place-items-center text-text-secondary hover:text-text-primary hover:bg-surface-hover rounded-lg transition-colors cursor-pointer"
          title="Zoom in (+)"
          aria-label="Zoom in"
        >
          <ZoomIn size={15} />
        </button>
        <div className="w-[1px] h-4 bg-border/60 mx-1" />
        <button
          onClick={handleHomeView}
          className="touch:min-h-11 p-1.5 text-primary hover:bg-primary/20 rounded-lg transition-colors cursor-pointer flex items-center gap-1 font-semibold text-xs"
          title="Home / center view on AST trees"
          aria-label="Center view on expression trees"
        >
          <Compass size={15} />
          <span>Home</span>
        </button>
      </div>
    </div>
  );
}
