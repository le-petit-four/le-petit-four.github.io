import { hierarchy, tree as d3Tree } from 'd3-hierarchy';
import type { ExprNode } from './ast';

export interface LayoutNode {
  path: string;
  node: ExprNode;
  x: number; // center X relative to tree bounds
  y: number; // top Y relative to tree bounds
  width: number;
  height: number;
  subtreeWidth: number;
  children: LayoutNode[];
  collapsed: boolean;
  isMatrix: boolean;
}

export interface Edge {
  id: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export interface SpringOffset {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface HierarchyItem {
  path: string;
  node: ExprNode;
  children?: HierarchyItem[];
}

export const LEVEL_HEIGHT = 68;
export const NODE_HEIGHT = 36;

/**
 * Extract raw child nodes for an AST node, including Matrix/Vector elements
 */
export function getRawChildren(node: ExprNode): ExprNode[] | null {
  switch (node.type) {
    case 'Operator':
      return node.args;
    case 'Assignment':
      return [node.value];
    case 'Equation':
      return [node.left, node.right];
    case 'Function':
      return node.args;
    case 'Matrix':
      return node.elements.flat();
    default:
      return null;
  }
}

/**
 * Estimate node pill width based on type and content length
 */
export function estimateNodeWidth(node: ExprNode): number {
  const rawChildren = getRawChildren(node);
  const extraPadding = rawChildren && rawChildren.length > 0 ? 28 : 0;

  let baseWidth = 100;
  switch (node.type) {
    case 'Constant':
      baseWidth = Math.max(72, String(node.value).length * 10 + 32);
      break;
    case 'Symbol':
      baseWidth = Math.max(72, String(node.name).length * 10 + 32);
      break;
    case 'Operator':
      baseWidth = Math.max(84, String(node.operator).length * 12 + 52);
      break;
    case 'Assignment':
      baseWidth = Math.max(100, String(node.name).length * 10 + 64);
      break;
    case 'Equation':
      baseWidth = 84;
      break;
    case 'Function':
      baseWidth = Math.max(92, String(node.fn).length * 10 + 60);
      break;
    case 'Matrix': {
      const cols = node.elements[0]?.length || 1;
      baseWidth = Math.max(120, cols * 56 + 36);
      break;
    }
    default:
      baseWidth = 100;
  }
  return baseWidth + extraPadding;
}

export function buildHierarchyItem(
  node: ExprNode,
  path: string = '0',
  collapsedPaths: Set<string> = new Set()
): HierarchyItem {
  const isCollapsed = collapsedPaths.has(path);
  const rawChildren = getRawChildren(node);
  const children =
    !isCollapsed && rawChildren && rawChildren.length > 0
      ? rawChildren.map((child, i) => buildHierarchyItem(child, `${path}-${i}`, collapsedPaths))
      : undefined;

  return {
    path,
    node,
    children,
  };
}

/**
 * d3-hierarchy Tidy Tree Layout Calculation Engine:
 * Uses d3.hierarchy and d3.tree (Reingold-Tilford algorithm) with dynamic pill-width separation.
 */
export function buildLayout(
  node: ExprNode,
  path: string = '0',
  collapsedPaths: Set<string> = new Set()
): LayoutNode {
  const rootItem = buildHierarchyItem(node, path, collapsedPaths);
  const rootHierarchy = hierarchy<HierarchyItem>(rootItem, (d) => d.children);

  const treeLayout = d3Tree<HierarchyItem>()
    .nodeSize([80, LEVEL_HEIGHT])
    .separation((a, b) => {
      const widthA = estimateNodeWidth(a.data.node);
      const widthB = estimateNodeWidth(b.data.node);
      const avgWidth = (widthA + widthB) / 2;
      const baseGap = a.parent === b.parent ? 1.15 : 1.45;
      return (avgWidth / 70) * baseGap;
    });

  const layoutResult = treeLayout(rootHierarchy);

  let minX = Infinity;
  let maxX = -Infinity;
  layoutResult.each((nodeItem) => {
    const w = estimateNodeWidth(nodeItem.data.node);
    const left = nodeItem.x - w / 2;
    const right = nodeItem.x + w / 2;
    if (left < minX) minX = left;
    if (right > maxX) maxX = right;
  });

  const originShiftX = -minX + 32;
  const totalSubtreeWidth = Math.max(maxX - minX + 64, 140);

  function convertD3ToLayoutNode(d3Node: typeof layoutResult): LayoutNode {
    const w = estimateNodeWidth(d3Node.data.node);
    const collapsed = collapsedPaths.has(d3Node.data.path);
    const isMatrix = d3Node.data.node.type === 'Matrix';
    const children = (d3Node.children || []).map((child) => convertD3ToLayoutNode(child));

    return {
      path: d3Node.data.path,
      node: d3Node.data.node,
      x: d3Node.x + originShiftX,
      y: d3Node.depth * LEVEL_HEIGHT,
      width: w,
      height: NODE_HEIGHT,
      subtreeWidth: totalSubtreeWidth,
      children,
      collapsed,
      isMatrix,
    };
  }

  return convertD3ToLayoutNode(layoutResult);
}

export function findLayoutNodeByPath(root: LayoutNode | null, path: string): LayoutNode | null {
  if (!root) return null;
  if (root.path === path) return root;
  for (const child of root.children) {
    const found = findLayoutNodeByPath(child, path);
    if (found) return found;
  }
  return null;
}

export function collectSubtreePaths(node: LayoutNode, pathsAcc: string[] = []): string[] {
  pathsAcc.push(node.path);
  node.children.forEach((child) => collectSubtreePaths(child, pathsAcc));
  return pathsAcc;
}

/**
 * Collect raw unshifted layout node coordinates and edge links into flat arrays.
 */
export function flattenTreeRaw(
  layoutNode: LayoutNode,
  dragOffsets: Map<string, { x: number; y: number }>,
  baseOriginX: number,
  topPadding: number = 48,
  nodesAcc: Array<{ layout: LayoutNode; rawX: number; rawY: number }> = [],
  edgesAcc: Array<{
    id: string;
    fromPath: string;
    toPath: string;
    fromRaw: { x: number; y: number };
    toRaw: { x: number; y: number };
  }> = []
) {
  const drag = dragOffsets.get(layoutNode.path) || { x: 0, y: 0 };
  const rawX = baseOriginX + layoutNode.x + drag.x;
  const rawY = topPadding + layoutNode.y + drag.y;

  nodesAcc.push({ layout: layoutNode, rawX, rawY });

  if (!layoutNode.collapsed && layoutNode.children.length > 0) {
    layoutNode.children.forEach((child) => {
      const childDrag = dragOffsets.get(child.path) || { x: 0, y: 0 };
      const childRawX = baseOriginX + child.x + childDrag.x;
      const childRawY = topPadding + child.y + childDrag.y;

      edgesAcc.push({
        id: `${layoutNode.path}->${child.path}`,
        fromPath: layoutNode.path,
        toPath: child.path,
        fromRaw: { x: rawX, y: rawY + layoutNode.height / 2 },
        toRaw: { x: childRawX, y: childRawY + child.height / 2 },
      });

      flattenTreeRaw(child, dragOffsets, baseOriginX, topPadding, nodesAcc, edgesAcc);
    });
  }

  return { nodes: nodesAcc, edges: edgesAcc };
}

/**
 * Where a node pill is drawn: centre X, top Y, and pill height. Connector
 * endpoints are derived from these, so a line is always attached to the pill
 * positions it is computed from.
 */
export interface NodeBox {
  x: number;
  y: number;
  height: number;
}

/** A parent -> child connector, identified by the two node paths. */
export interface EdgeLink {
  id: string;
  fromPath: string;
  toPath: string;
}

/** Path of the pseudo drag target that moves the whole tree (the header badge). */
export const HEADER_DRAG_PATH = '__HEADER__';

/**
 * Rate (per second) at which displayed node positions approach their targets
 * when they are not being dragged. About 95 % of the distance is covered in
 * 170 ms, close to the old 300 ms CSS ease-out.
 */
export const NODE_EASE_RATE = 18;

/** Distance (px) below which an easing node snaps to its target. */
const SNAP_DISTANCE = 0.1;

/**
 * Paths that move with a dragged node: the node and every node in its
 * subtree of `root`. With the visible layout these are the pills that follow
 * the pointer 1:1, without easing. With the full layout they also include
 * the hidden children of a collapsed node, which must get the same offset to
 * stay under it. Dragging the header moves the whole tree through the
 * parent, not through node offsets, so it pins nothing.
 */
export function dragDrivenPaths(root: LayoutNode | null, dragPath: string | null): Set<string> {
  if (!root || dragPath === null || dragPath === HEADER_DRAG_PATH) return new Set();
  const target = findLayoutNodeByPath(root, dragPath);
  return new Set(target ? collectSubtreePaths(target) : [dragPath]);
}

/**
 * Advance displayed node positions one frame towards their targets, in place.
 *
 * - A node without a displayed position yet (first render, newly expanded)
 *   appears at its target.
 * - A node in `instantPaths` (being dragged) jumps to its target.
 * - Any other node eases exponentially towards its target and snaps when
 *   close.
 * - Displayed positions for nodes that no longer exist are dropped.
 *
 * Returns true while at least one node is still moving.
 */
export function stepNodePositions(
  displayed: Map<string, NodeBox>,
  targets: ReadonlyMap<string, NodeBox>,
  dt: number,
  instantPaths: ReadonlySet<string> = new Set(),
  rate: number = NODE_EASE_RATE
): boolean {
  for (const path of displayed.keys()) {
    if (!targets.has(path)) displayed.delete(path);
  }

  const alpha = dt > 0 ? 1 - Math.exp(-rate * dt) : 0;
  let moving = false;

  targets.forEach((target, path) => {
    const current = displayed.get(path);
    if (!current || instantPaths.has(path)) {
      displayed.set(path, { ...target });
      return;
    }
    const dx = target.x - current.x;
    const dy = target.y - current.y;
    if (Math.hypot(dx, dy) <= SNAP_DISTANCE) {
      displayed.set(path, { ...target });
      return;
    }
    const x = current.x + dx * alpha;
    const y = current.y + dy * alpha;
    if (Math.hypot(target.x - x, target.y - y) <= SNAP_DISTANCE) {
      displayed.set(path, { ...target });
    } else {
      displayed.set(path, { x, y, height: target.height });
      moving = true;
    }
  });

  return moving;
}

/**
 * Connector endpoints for a link, taken from the given node positions: the
 * vertical centre of the parent pill to the vertical centre of the child pill.
 * Returns null if either node has no position.
 */
export function edgeFromBoxes(link: EdgeLink, boxes: ReadonlyMap<string, NodeBox>): Edge | null {
  const from = boxes.get(link.fromPath);
  const to = boxes.get(link.toPath);
  if (!from || !to) return null;
  return {
    id: link.id,
    from: { x: from.x, y: from.y + from.height / 2 },
    to: { x: to.x, y: to.y + to.height / 2 },
  };
}

/** Spring constants for the connector "wobble" after a drag. */
export const SPRING_STIFFNESS = 220;
export const SPRING_DAMPING = 14;

/**
 * Advance connector springs one frame, in place. Springs that have settled
 * are removed. Returns true while any spring is still moving.
 */
export function stepSprings(springs: Map<string, SpringOffset>, dt: number): boolean {
  let active = false;
  springs.forEach((spring, id) => {
    const ax = -SPRING_STIFFNESS * spring.x - SPRING_DAMPING * spring.vx;
    const ay = -SPRING_STIFFNESS * spring.y - SPRING_DAMPING * spring.vy;
    const vx = spring.vx + ax * dt;
    const vy = spring.vy + ay * dt;
    const x = spring.x + vx * dt;
    const y = spring.y + vy * dt;
    if (Math.abs(x) < 0.15 && Math.abs(y) < 0.15 && Math.abs(vx) < 0.5 && Math.abs(vy) < 0.5) {
      springs.delete(id);
    } else {
      springs.set(id, { x, y, vx, vy });
      active = true;
    }
  });
  return active;
}

export function calculateConnectorPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  spring: SpringOffset = { x: 0, y: 0, vx: 0, vy: 0 }
): string {
  if (
    !from ||
    !to ||
    !Number.isFinite(from.x) ||
    !Number.isFinite(from.y) ||
    !Number.isFinite(to.x) ||
    !Number.isFinite(to.y)
  ) {
    return '';
  }

  const safeSpringX = Number.isFinite(spring?.x) ? spring.x : 0;
  const safeSpringY = Number.isFinite(spring?.y) ? spring.y : 0;

  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;

  const controlX = midX + safeSpringX;
  const controlY = midY + safeSpringY;

  if (Math.abs(safeSpringX) < 0.2 && Math.abs(safeSpringY) < 0.2) {
    return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  }

  return `M ${from.x} ${from.y} Q ${controlX} ${controlY}, ${to.x} ${to.y}`;
}

/**
 * Drag offsets that keep the node at `path` where it is when the tree is laid
 * out again with `collapsedAfter` instead of `collapsedBefore` (a node was
 * collapsed or expanded). The tidy-tree layout recentres everything, so the
 * toggled node would jump away from the pointer; instead the whole tree,
 * hidden nodes included, is shifted by the node's jump in the other
 * direction, and the change grows or shrinks around it.
 */
export function offsetsKeepingNodeInPlace(
  node: ExprNode,
  path: string,
  collapsedBefore: Set<string>,
  collapsedAfter: Set<string>,
  offsets: ReadonlyMap<string, { x: number; y: number }>,
): Map<string, { x: number; y: number }> {
  const before = findLayoutNodeByPath(buildLayout(node, '0', collapsedBefore), path);
  const after = findLayoutNodeByPath(buildLayout(node, '0', collapsedAfter), path);
  const next = new Map(offsets);
  if (!before || !after) return next;
  const dx = before.x - after.x;
  const dy = before.y - after.y;
  if (dx === 0 && dy === 0) return next;
  for (const p of collectSubtreePaths(buildLayout(node))) {
    const o = offsets.get(p) ?? { x: 0, y: 0 };
    next.set(p, { x: o.x + dx, y: o.y + dy });
  }
  return next;
}
