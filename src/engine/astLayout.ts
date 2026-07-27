import { hierarchy, tree as d3Tree } from 'd3-hierarchy';
import type { ManifoldNode } from './ast';

export interface LayoutNode {
  path: string;
  node: ManifoldNode;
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
  node: ManifoldNode;
  children?: HierarchyItem[];
}

export const LEVEL_HEIGHT = 68;
export const NODE_HEIGHT = 36;

/**
 * Extract raw child nodes for an AST node, including Matrix/Vector elements
 */
export function getRawChildren(node: ManifoldNode): ManifoldNode[] | null {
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
export function estimateNodeWidth(node: ManifoldNode): number {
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
  node: ManifoldNode,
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
  node: ManifoldNode,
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
  edgesAcc: Array<{ id: string; fromRaw: { x: number; y: number }; toRaw: { x: number; y: number } }> = []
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
        fromRaw: { x: rawX, y: rawY + layoutNode.height / 2 },
        toRaw: { x: childRawX, y: childRawY + child.height / 2 },
      });

      flattenTreeRaw(child, dragOffsets, baseOriginX, topPadding, nodesAcc, edgesAcc);
    });
  }

  return { nodes: nodesAcc, edges: edgesAcc };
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
