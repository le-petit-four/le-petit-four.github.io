import { useState, useMemo, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { RotateCcw, GripVertical } from 'lucide-react';
import type { ExprNode } from '../engine/ast';
import NodePill from './ast/NodePill';
import {
  buildLayout,
  flattenTreeRaw,
  calculateConnectorPath,
  getRawChildren,
  dragDrivenPaths,
  stepNodePositions,
  stepSprings,
  edgeFromBoxes,
  HEADER_DRAG_PATH,
  offsetsKeepingNodeInPlace,
  NODE_HEIGHT,
  type LayoutNode,
  type EdgeLink,
  type NodeBox,
  type SpringOffset,
} from '../engine/astLayout';

interface VisualASTProps {
  node: ExprNode;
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

  // Node pills and connector lines are both positioned by one animation loop
  // that writes to the DOM directly. Lines are computed from the same displayed
  // node positions as the pills, so they stay attached while nodes are dragged,
  // eased after collapse/expand or reset, and while the connector springs ring.
  const springOffsetsRef = useRef<Map<string, SpringOffset>>(new Map());
  const displayedBoxesRef = useRef<Map<string, NodeBox>>(new Map());
  const targetBoxesRef = useRef<Map<string, NodeBox>>(new Map());
  const linksRef = useRef<EdgeLink[]>([]);
  const instantPathsRef = useRef<Set<string>>(new Set());
  const nodeElRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const pathRefs = useRef<Map<string, SVGPathElement>>(new Map());
  const shadowPathRefs = useRef<Map<string, SVGPathElement>>(new Map());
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

  // The toggled node stays where it is (so it can be clicked again without
  // moving the pointer); the rest of the tree moves around it.
  const toggleCollapse = useCallback((path: string) => {
    const next = new Set(collapsedPaths);
    if (next.has(path)) next.delete(path);
    else next.add(path);
    if (node) setDragOffsets((prev) => offsetsKeepingNodeInPlace(node, path, collapsedPaths, next, prev));
    setCollapsedPaths(next);
  }, [node, collapsedPaths]);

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

  const targetBoxes = useMemo(() => {
    const boxes = new Map<string, NodeBox>();
    rawFlatNodes.forEach(({ layout, rawX, rawY }) => {
      boxes.set(layout.path, { x: rawX, y: rawY, height: layout.height });
    });
    return boxes;
  }, [rawFlatNodes]);

  const links = useMemo<EdgeLink[]>(
    () => rawFlatEdges.map(({ id, fromPath, toPath }) => ({ id, fromPath, toPath })),
    [rawFlatEdges]
  );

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

  // Write the displayed node positions and the connectors derived from them
  const paint = useCallback(() => {
    const boxes = displayedBoxesRef.current;
    boxes.forEach((box, path) => {
      const el = nodeElRefs.current.get(path);
      if (el) {
        el.style.left = `${box.x}px`;
        el.style.top = `${box.y}px`;
      }
    });
    linksRef.current.forEach((link) => {
      const edge = edgeFromBoxes(link, boxes);
      const d = edge ? calculateConnectorPath(edge.from, edge.to, springOffsetsRef.current.get(link.id)) : '';
      pathRefs.current.get(link.id)?.setAttribute('d', d);
      shadowPathRefs.current.get(link.id)?.setAttribute('d', d);
    });
  }, []);

  // Single animation loop: node easing and connector springs share each frame
  const startAnimationLoop = useCallback(() => {
    if (animFrameRef.current !== null) return;

    let lastTime = performance.now();

    const loop = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.033);
      lastTime = now;

      const nodesMoving = stepNodePositions(
        displayedBoxesRef.current,
        targetBoxesRef.current,
        dt,
        instantPathsRef.current
      );

      const liveEdgeIds = new Set(linksRef.current.map((l) => l.id));
      springOffsetsRef.current.forEach((_, id) => {
        if (!liveEdgeIds.has(id)) springOffsetsRef.current.delete(id);
      });
      const springsMoving = stepSprings(springOffsetsRef.current, dt);

      paint();

      animFrameRef.current = nodesMoving || springsMoving ? requestAnimationFrame(loop) : null;
    };
    animFrameRef.current = requestAnimationFrame(loop);
  }, [paint]);

  // Nodes under the active drag follow the pointer 1:1; everything else eases
  const instantPaths = useMemo(
    () => dragDrivenPaths(layoutRoot, activeDragState?.path ?? null),
    [layoutRoot, activeDragState?.path]
  );

  // Apply new targets before paint: new nodes appear in place, dragged nodes
  // jump, the rest keep their displayed position and ease from there.
  useLayoutEffect(() => {
    targetBoxesRef.current = targetBoxes;
    linksRef.current = links;
    instantPathsRef.current = instantPaths;
    const moving = stepNodePositions(displayedBoxesRef.current, targetBoxes, 0, instantPaths);
    paint();
    if (moving || springOffsetsRef.current.size > 0) startAnimationLoop();
  }, [targetBoxes, links, instantPaths, paint, startAnimationLoop]);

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

      const isHeaderDrag = activeDragState.path === HEADER_DRAG_PATH;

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
            ? linksRef.current
            : linksRef.current.filter(
                (link) => subtreePathsSet.has(link.fromPath) || subtreePathsSet.has(link.toPath)
              );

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
            startAnimationLoop();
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
      if (e.pointerId !== activeDragState.pointerId) return;
      const duration = performance.now() - activeDragState.startTime;
      const distance = Math.hypot(e.clientX - activeDragState.startX, e.clientY - activeDragState.startY);

      if (e.type === 'pointerup' && distance < 6 && duration < 350 && activeDragState.path !== HEADER_DRAG_PATH) {
        toggleCollapse(activeDragState.path);
      }
      endDrag();
    };

    const endDrag = () => {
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

    // A second finger makes it a pinch of the whole panel (ASTExplorerPanel).
    const handleSecondFinger = (e: PointerEvent) => {
      if (e.pointerId !== activeDragState.pointerId) endDrag();
    };

    window.addEventListener('pointerdown', handleSecondFinger, true);
    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);
    return () => {
      window.removeEventListener('pointerdown', handleSecondFinger, true);
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
    };
  }, [activeDragState, resolveNodeOverlaps, startAnimationLoop, toggleCollapse, zoom]);

  if (!node || !layoutRoot) return null;

  const handlePointerDown = (path: string, e: React.PointerEvent) => {
    if (!e.isPrimary) return;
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
    // From the full layout, so the hidden children of a collapsed node move
    // with it and are still under it when it is expanded again.
    const subtreePaths = dragDrivenPaths(fullLayoutRoot, path);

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
    if (!e.isPrimary) return;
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
      path: HEADER_DRAG_PATH,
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
            className="absolute z-20 touch-none cursor-grab active:cursor-grabbing select-none"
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
                style={{ backgroundColor: exprColor || 'var(--color-lavande)' }}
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
          {/* Path data is written by paint() from the displayed node positions */}
          {links.map((link) => (
            <g key={link.id}>
              {/* Background line shadow */}
              <path
                ref={(el) => {
                  if (el) shadowPathRefs.current.set(link.id, el);
                  else shadowPathRefs.current.delete(link.id);
                }}
                fill="none"
                stroke="rgba(0,0,0,0.4)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {/* Glowing connector line */}
              <path
                ref={(el) => {
                  if (el) pathRefs.current.set(link.id, el);
                  else pathRefs.current.delete(link.id);
                }}
                fill="none"
                stroke="var(--color-primary)" strokeOpacity={0.65}
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          ))}
        </svg>

        {/* Node Pills Layer */}
        {flatNodes.map(({ layout }) => {
          const rawChildren = getRawChildren(layout.node);
          const hasChildren = rawChildren && rawChildren.length > 0;
          const isDraggingThisNode = activeDragState?.path === layout.path;

          return (
            <div
              key={layout.path}
              ref={(el) => {
                if (el) nodeElRefs.current.set(layout.path, el);
                else nodeElRefs.current.delete(layout.path);
              }}
              className="absolute touch-none"
              // left/top are written by paint(), in the same frame as the connectors
              style={{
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
