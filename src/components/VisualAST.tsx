import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { RotateCcw, GripVertical } from 'lucide-react';
import type { ManifoldNode } from '../engine/ast';
import NodePill from './ast/NodePill';
import {
  buildLayout,
  findLayoutNodeByPath,
  collectSubtreePaths,
  flattenTreeRaw,
  calculateConnectorPath,
  getRawChildren,
  NODE_HEIGHT,
  type LayoutNode,
  type Edge,
  type SpringOffset,
} from '../engine/astLayout';

interface VisualASTProps {
  node: ManifoldNode;
  exprIndex?: number;
  exprColor?: string;
  mathjsString?: string;
  zoom?: number;
  onDragChange?: (isDragging: boolean) => void;
  onTreePosChange?: (delta: { dx: number; dy: number }) => void;
  onBoundsChange?: (bounds: {
    width: number;
    height: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    shiftX: number;
    shiftY: number;
    nodes: Array<{ path: string; relX: number; relY: number; width: number; height: number }>;
  }) => void;
  onPointerUpAfterDrag?: () => void;
}

export default function VisualAST({
  node,
  exprIndex,
  exprColor,
  mathjsString,
  zoom = 1,
  onDragChange,
  onTreePosChange,
  onBoundsChange,
  onPointerUpAfterDrag,
}: VisualASTProps) {
  const [collapsedPaths, setCollapsedPaths] = useState<Set<string>>(new Set());
  const [dragOffsets, setDragOffsets] = useState<Map<string, { x: number; y: number }>>(new Map());

  // Direct SVG DOM manipulation for lag-free 60fps spring physics
  const springOffsetsRef = useRef<Map<string, SpringOffset>>(new Map());
  const pathRefs = useRef<Map<string, SVGPathElement | null>>(new Map());
  const shadowPathRefs = useRef<Map<string, SVGPathElement | null>>(new Map());
  const prevDragPosRef = useRef<{ x: number; y: number; scrollX: number; scrollY: number } | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Store callbacks in refs to maintain stable references in pointer gesture effects
  const onTreePosChangeRef = useRef(onTreePosChange);
  onTreePosChangeRef.current = onTreePosChange;

  const onPointerUpAfterDragRef = useRef(onPointerUpAfterDrag);
  onPointerUpAfterDragRef.current = onPointerUpAfterDrag;

  const onDragChangeRef = useRef(onDragChange);
  onDragChangeRef.current = onDragChange;

  // Cleanup spring physics animation frame loop on unmount
  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, []);

  // Active gesture tracking state
  const [activeDragState, setActiveDragState] = useState<{
    path: string;
    pointerId: number;
    targetEl: HTMLElement | null;
    startTime: number;
    startX: number;
    startY: number;
    initialScrollLeft: number;
    initialScrollTop: number;
    initialOffsets: Map<string, { x: number; y: number }>;
    hasDragged: boolean;
  } | null>(null);

  const toggleCollapse = useCallback((path: string) => {
    setCollapsedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const fullLayoutRoot = useMemo(() => {
    if (!node) return null;
    return buildLayout(node, '0', new Set());
  }, [node]);

  const layoutRoot = useMemo(() => {
    if (!node) return null;
    return buildLayout(node, '0', collapsedPaths);
  }, [node, collapsedPaths]);

  const topPaddingOffset = exprIndex !== undefined ? 48 : 16;

  const { baseWidth, baseHeight, baseOriginX } = useMemo(() => {
    if (!fullLayoutRoot) return { baseWidth: 200, baseHeight: 120, baseOriginX: 100 };

    const baseSubtreeWidth = fullLayoutRoot.subtreeWidth;
    const paddingX = 8;
    const width = Math.max(baseSubtreeWidth + paddingX * 2, 140);

    function getMaxDepth(n: LayoutNode): number {
      if (n.children.length === 0) return n.y;
      return Math.max(...n.children.map(getMaxDepth));
    }

    const maxY = getMaxDepth(fullLayoutRoot);
    const height = maxY + NODE_HEIGHT + (exprIndex !== undefined ? 60 : 20);
    const originX = (width - baseSubtreeWidth) / 2;

    return { baseWidth: width, baseHeight: height, baseOriginX: originX };
  }, [fullLayoutRoot, exprIndex]);

  // Flatten raw tree coordinates
  const { nodes: rawFlatNodes, edges: rawFlatEdges } = useMemo(() => {
    if (!layoutRoot) return { nodes: [], edges: [] };
    return flattenTreeRaw(layoutRoot, dragOffsets, baseOriginX, topPaddingOffset);
  }, [layoutRoot, dragOffsets, baseOriginX, topPaddingOffset]);

  // Calculate 4-side tree extents (minX, maxX, minY, maxY) and canvas dimensions
  const { minX, maxX, minY, maxY, canvasWidth, canvasHeight } = useMemo(() => {
    if (rawFlatNodes.length === 0) {
      return {
        minX: 0,
        maxX: baseWidth,
        minY: 0,
        maxY: baseHeight,
        canvasWidth: baseWidth,
        canvasHeight: baseHeight,
      };
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    rawFlatNodes.forEach(({ rawX, rawY, layout }) => {
      const l = rawX - layout.width / 2;
      const r = rawX + layout.width / 2;
      const t = rawY;
      const b = rawY + layout.height;

      if (l < minX) minX = l;
      if (r > maxX) maxX = r;
      if (t < minY) minY = t;
      if (b > maxY) maxY = b;
    });

    const w = Math.max(baseWidth, maxX + 24);
    const h = Math.max(baseHeight, maxY + 24);

    return { minX, maxX, minY, maxY, canvasWidth: w, canvasHeight: h };
  }, [rawFlatNodes, baseWidth, baseHeight]);

  // Render nodes directly at raw tree coordinates for 1:1 mouse tracking
  const flatNodes = useMemo(() => {
    return rawFlatNodes.map((item) => ({
      layout: item.layout,
      renderX: item.rawX,
      renderY: item.rawY,
    }));
  }, [rawFlatNodes]);

  // Notify parent of updated AST dimensions and node positions
  useEffect(() => {
    if (!onBoundsChange) return;
    onBoundsChange({
      width: canvasWidth,
      height: canvasHeight,
      minX,
      maxX,
      minY,
      maxY,
      shiftX: 0,
      shiftY: 0,
      nodes: flatNodes.map((item) => ({
        path: item.layout.path,
        relX: item.renderX,
        relY: item.renderY,
        width: item.layout.width,
        height: item.layout.height,
      })),
    });
  }, [canvasWidth, canvasHeight, minX, maxX, minY, maxY, flatNodes, onBoundsChange]);

  const flatEdges = useMemo(() => {
    return rawFlatEdges.map((edge) => ({
      id: edge.id,
      from: { x: edge.fromRaw.x, y: edge.fromRaw.y },
      to: { x: edge.toRaw.x, y: edge.toRaw.y },
    }));
  }, [rawFlatEdges]);

  const flatEdgesRef = useRef<Edge[]>(flatEdges);
  flatEdgesRef.current = flatEdges;

  // Passive Node Repelling Resolution Algorithm (Runs on pointerup)
  const resolveNodeOverlaps = useCallback(() => {
    setDragOffsets((prev) => {
      if (flatNodes.length < 2) return prev;

      let hasOverlap = false;
      const next = new Map(prev);
      const minDistance = 48;

      for (let i = 0; i < flatNodes.length; i++) {
        for (let j = i + 1; j < flatNodes.length; j++) {
          const n1 = flatNodes[i];
          const n2 = flatNodes[j];

          const dx = n1.renderX - n2.renderX;
          const dy = n1.renderY - n2.renderY;
          const dist = Math.hypot(dx, dy);

          if (dist < minDistance) {
            hasOverlap = true;
            const overlap = minDistance - (dist || 1);
            const dirX = dist > 0.1 ? dx / dist : 0.707;
            const dirY = dist > 0.1 ? dy / dist : 0.707;
            const pushDist = overlap / 2;

            const n1Offset = prev.get(n1.layout.path) || { x: 0, y: 0 };
            next.set(n1.layout.path, {
              x: n1Offset.x + dirX * pushDist,
              y: n1Offset.y + dirY * pushDist,
            });

            const n2Offset = prev.get(n2.layout.path) || { x: 0, y: 0 };
            next.set(n2.layout.path, {
              x: n2Offset.x - dirX * pushDist,
              y: n2Offset.y - dirY * pushDist,
            });
          }
        }
      }

      return hasOverlap ? next : prev;
    });
  }, [flatNodes]);

  // Direct DOM Spring Physics Animation Loop
  const startPhysicsLoop = useCallback(() => {
    if (animFrameRef.current !== null) return;

    let lastTime = performance.now();

    const loop = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.033);
      lastTime = now;

      const k = 220;
      const c = 14;
      let hasActiveMotion = false;
      const edgesMap = new Map(flatEdgesRef.current.map((e) => [e.id, e]));

      springOffsetsRef.current.forEach((spring, edgeId) => {
        const edge = edgesMap.get(edgeId);
        if (!edge) {
          springOffsetsRef.current.delete(edgeId);
          return;
        }

        const ax = -k * spring.x - c * spring.vx;
        const ay = -k * spring.y - c * spring.vy;
        const vx = spring.vx + ax * dt;
        const vy = spring.vy + ay * dt;
        const x = spring.x + vx * dt;
        const y = spring.y + vy * dt;

        const pathEl = pathRefs.current.get(edgeId);
        const shadowPathEl = shadowPathRefs.current.get(edgeId);

        if (Math.abs(x) < 0.15 && Math.abs(y) < 0.15 && Math.abs(vx) < 0.5 && Math.abs(vy) < 0.5) {
          springOffsetsRef.current.delete(edgeId);
          const straightD = calculateConnectorPath(edge.from, edge.to, { x: 0, y: 0, vx: 0, vy: 0 });
          if (pathEl) pathEl.setAttribute('d', straightD);
          if (shadowPathEl) shadowPathEl.setAttribute('d', straightD);
        } else {
          hasActiveMotion = true;
          springOffsetsRef.current.set(edgeId, { x, y, vx, vy });
          const curvedD = calculateConnectorPath(edge.from, edge.to, { x, y, vx, vy });
          if (pathEl) pathEl.setAttribute('d', curvedD);
          if (shadowPathEl) shadowPathEl.setAttribute('d', curvedD);
        }
      });

      if (hasActiveMotion && springOffsetsRef.current.size > 0) {
        animFrameRef.current = requestAnimationFrame(loop);
      } else {
        animFrameRef.current = null;
      }
    };
    animFrameRef.current = requestAnimationFrame(loop);
  }, []);

  // Pointer Lifecycle Event Listeners
  useEffect(() => {
    if (!activeDragState) return;

    const handleWindowPointerMove = (e: PointerEvent) => {
      const container = activeDragState.targetEl
        ? (activeDragState.targetEl.closest('.overflow-auto') as HTMLElement | null)
        : null;

      // Viewport autoscroll when dragging near workspace edges
      if (container) {
        const rect = container.getBoundingClientRect();
        const edgeThreshold = 50;
        const scrollSpeed = 10;

        if (e.clientX < rect.left + edgeThreshold) {
          container.scrollLeft -= scrollSpeed;
        } else if (e.clientX > rect.right - edgeThreshold) {
          container.scrollLeft += scrollSpeed;
        }

        if (e.clientY < rect.top + edgeThreshold) {
          container.scrollTop -= scrollSpeed;
        } else if (e.clientY > rect.bottom - edgeThreshold) {
          container.scrollTop += scrollSpeed;
        }
      }

      const currentScrollLeft = container ? container.scrollLeft : activeDragState.initialScrollLeft;
      const currentScrollTop = container ? container.scrollTop : activeDragState.initialScrollTop;

      const scrollDeltaX = currentScrollLeft - activeDragState.initialScrollLeft;
      const scrollDeltaY = currentScrollTop - activeDragState.initialScrollTop;

      const workspaceDx = (e.clientX - activeDragState.startX + scrollDeltaX) / zoom;
      const workspaceDy = (e.clientY - activeDragState.startY + scrollDeltaY) / zoom;

      const distance = Math.hypot(workspaceDx, workspaceDy);

      if (distance > 5 && !activeDragState.hasDragged) {
        setActiveDragState((prev) => (prev ? { ...prev, hasDragged: true } : null));
      }

      const isHeaderDrag = activeDragState.path === '__HEADER__';

      if (prevDragPosRef.current) {
        const moveX = (e.clientX - prevDragPosRef.current.x + (currentScrollLeft - prevDragPosRef.current.scrollX)) / zoom;
        const moveY = (e.clientY - prevDragPosRef.current.y + (currentScrollTop - prevDragPosRef.current.scrollY)) / zoom;

        if (isHeaderDrag) {
          onTreePosChangeRef.current?.({ dx: moveX, dy: moveY });
        } else {
          setDragOffsets((prev) => {
            const next = new Map(prev);
            activeDragState.initialOffsets.forEach((initial, p) => {
              next.set(p, { x: initial.x + workspaceDx, y: initial.y + workspaceDy });
            });
            return next;
          });
        }

        if (Math.hypot(moveX, moveY) > 0.5) {
          const subtreePathsSet = new Set(activeDragState.initialOffsets.keys());
          const connectedEdges = isHeaderDrag
            ? flatEdgesRef.current
            : flatEdgesRef.current.filter((edge) => {
                const [fromPath, toPath] = edge.id.split('->');
                return subtreePathsSet.has(fromPath) || subtreePathsSet.has(toPath);
              });

          if (connectedEdges.length > 0) {
            connectedEdges.forEach((edge) => {
              const current = springOffsetsRef.current.get(edge.id) || { x: 0, y: 0, vx: 0, vy: 0 };
              springOffsetsRef.current.set(edge.id, {
                ...current,
                x: Math.max(-40, Math.min(40, current.x - moveX * 0.4)),
                y: Math.max(-40, Math.min(40, current.y - moveY * 0.4)),
                vx: current.vx - moveX * 1.4,
                vy: current.vy - moveY * 1.4,
              });
            });
            startPhysicsLoop();
          }
        }
      }

      prevDragPosRef.current = {
        x: e.clientX,
        y: e.clientY,
        scrollX: currentScrollLeft,
        scrollY: currentScrollTop,
      };
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      const duration = performance.now() - activeDragState.startTime;
      const distance = Math.hypot(e.clientX - activeDragState.startX, e.clientY - activeDragState.startY);

      if (distance < 6 && duration < 350 && activeDragState.path !== '__HEADER__') {
        toggleCollapse(activeDragState.path);
      }

      resolveNodeOverlaps();
      onPointerUpAfterDragRef.current?.();

      if (activeDragState.targetEl) {
        try {
          activeDragState.targetEl.releasePointerCapture(activeDragState.pointerId);
        } catch {
          // Ignore release error
        }
      }
      prevDragPosRef.current = null;
      setActiveDragState(null);
      onDragChangeRef.current?.(false);
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
    };
  }, [activeDragState, resolveNodeOverlaps, startPhysicsLoop, toggleCollapse, zoom]);

  if (!node || !layoutRoot) return null;

  const handlePointerDown = (path: string, e: React.PointerEvent) => {
    e.stopPropagation();
    const targetEl = e.currentTarget as HTMLElement;
    try {
      targetEl.setPointerCapture(e.pointerId);
    } catch {
      // Fallback
    }

    const container = targetEl.closest('.overflow-auto') as HTMLElement | null;
    const initialScrollLeft = container ? container.scrollLeft : 0;
    const initialScrollTop = container ? container.scrollTop : 0;

    const initialOffsets = new Map<string, { x: number; y: number }>();
    const targetLayoutNode = findLayoutNodeByPath(layoutRoot, path);
    const subtreePaths = targetLayoutNode ? collectSubtreePaths(targetLayoutNode) : [path];

    subtreePaths.forEach((p) => {
      const currentOffset = dragOffsets.get(p) || { x: 0, y: 0 };
      initialOffsets.set(p, currentOffset);
    });

    prevDragPosRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollX: initialScrollLeft,
      scrollY: initialScrollTop,
    };

    setActiveDragState({
      path,
      pointerId: e.pointerId,
      targetEl,
      startTime: performance.now(),
      startX: e.clientX,
      startY: e.clientY,
      initialScrollLeft,
      initialScrollTop,
      initialOffsets,
      hasDragged: false,
    });
    onDragChange?.(true);
  };

  const handleHeaderPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    const targetEl = e.currentTarget as HTMLElement;
    try {
      targetEl.setPointerCapture(e.pointerId);
    } catch {
      // Fallback
    }

    const container = targetEl.closest('.overflow-auto') as HTMLElement | null;
    const initialScrollLeft = container ? container.scrollLeft : 0;
    const initialScrollTop = container ? container.scrollTop : 0;

    const initialOffsets = new Map<string, { x: number; y: number }>();
    flatNodes.forEach((n) => {
      const offset = dragOffsets.get(n.layout.path) || { x: 0, y: 0 };
      initialOffsets.set(n.layout.path, offset);
    });

    prevDragPosRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollX: initialScrollLeft,
      scrollY: initialScrollTop,
    };

    setActiveDragState({
      path: '__HEADER__',
      pointerId: e.pointerId,
      targetEl,
      startTime: performance.now(),
      startX: e.clientX,
      startY: e.clientY,
      initialScrollLeft,
      initialScrollTop,
      initialOffsets,
      hasDragged: false,
    });
    onDragChange?.(true);
  };

  const handleResetLayout = () => {
    setDragOffsets(new Map());
    setCollapsedPaths(new Set());
    springOffsetsRef.current.clear();
    setActiveDragState(null);
    onDragChange?.(false);
  };

  const isCustomized = dragOffsets.size > 0 || collapsedPaths.size > 0;
  const rootDrag = dragOffsets.get(layoutRoot.path) || { x: 0, y: 0 };
  const rootRenderX = baseOriginX + layoutRoot.x + rootDrag.x;
  const rootRenderY = topPaddingOffset + layoutRoot.y + rootDrag.y;

  return (
    <div className="w-full flex flex-col items-center select-none relative">
      <div
        className="relative overflow-visible transition-[width,height] duration-75 ease-out"
        style={{
          width: canvasWidth,
          height: canvasHeight,
        }}
      >
        {/* Floating Draggable Expression Header Badge with Embedded Reset Button */}
        {exprIndex !== undefined && (
          <div
            className="absolute z-20 cursor-grab active:cursor-grabbing select-none"
            style={{
              left: rootRenderX,
              top: Math.max(10, rootRenderY - 42),
              transform: 'translate(-50%, 0)',
            }}
            onPointerDown={handleHeaderPointerDown}
            title="Drag header to move entire expression tree as a whole"
          >
            <div className="px-3 py-1.5 rounded-full bg-surface-hover/95 border border-border/80 shadow-md flex items-center gap-2 backdrop-blur-md hover:border-primary/50 transition-colors whitespace-nowrap flex-nowrap">
              <GripVertical size={12} className="text-text-secondary/60 shrink-0" />
              <span
                className="w-2 h-2 rounded-full shrink-0 shadow-sm"
                style={{ backgroundColor: exprColor || '#a78bfa' }}
              />
              <span className="bg-primary/15 text-primary text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider whitespace-nowrap shrink-0">
                Expr {exprIndex}
              </span>
              {mathjsString && (
                <span className="font-mono text-xs text-text-primary font-semibold whitespace-nowrap">
                  {mathjsString}
                </span>
              )}
              {isCustomized && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleResetLayout();
                  }}
                  className="ml-1 px-2 py-0.5 text-[10px] font-semibold rounded-md bg-primary/10 text-primary hover:bg-primary/20 border border-primary/30 transition-all cursor-pointer shadow-sm flex items-center gap-1 shrink-0"
                  title="Reset node positions and expand all subtrees"
                >
                  <RotateCcw size={11} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* SVG Connector Layer */}
        <svg
          className="absolute inset-0 pointer-events-none w-full h-full overflow-visible z-0"
          style={{ width: canvasWidth, height: canvasHeight }}
        >
          {flatEdges.map((edge) => {
            const spring = springOffsetsRef.current.get(edge.id) || { x: 0, y: 0, vx: 0, vy: 0 };
            const pathD = calculateConnectorPath(edge.from, edge.to, spring);
            if (!pathD) return null;

            return (
              <g key={edge.id}>
                {/* Background line shadow */}
                <path
                  ref={(el) => {
                    shadowPathRefs.current.set(edge.id, el);
                  }}
                  d={pathD}
                  fill="none"
                  stroke="rgba(0,0,0,0.4)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {/* Glowing connector line */}
                <path
                  ref={(el) => {
                    pathRefs.current.set(edge.id, el);
                  }}
                  d={pathD}
                  fill="none"
                  stroke="rgba(167, 139, 250, 0.65)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </g>
            );
          })}
        </svg>

        {/* Node Pills Layer */}
        {flatNodes.map(({ layout, renderX, renderY }) => {
          const rawChildren = getRawChildren(layout.node);
          const hasChildren = rawChildren && rawChildren.length > 0;
          const isDraggingThisNode = activeDragState?.path === layout.path;

          return (
            <div
              key={layout.path}
              className={`absolute ${!isDraggingThisNode ? 'transition-all duration-300 ease-out' : ''}`}
              style={{
                left: renderX,
                top: renderY,
                transform: 'translate(-50%, 0)',
                zIndex: isDraggingThisNode ? 30 : 10,
                userSelect: 'none',
              }}
              onPointerDown={(e) => handlePointerDown(layout.path, e)}
            >
              <NodePill
                node={layout.node}
                hasChildren={Boolean(hasChildren)}
                collapsed={layout.collapsed}
                isDragging={isDraggingThisNode}
                onToggleCollapse={() => toggleCollapse(layout.path)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
