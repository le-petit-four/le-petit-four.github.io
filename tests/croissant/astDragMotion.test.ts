import { describe, it, expect } from 'vitest';
import {
  buildLayout,
  flattenTreeRaw,
  dragDrivenPaths,
  stepNodePositions,
  stepSprings,
  edgeFromBoxes,
  HEADER_DRAG_PATH,
  offsetsKeepingNodeInPlace,
  findLayoutNodeByPath,
  type NodeBox,
  type SpringOffset,
} from '../../src/apps/croissant/engine/astLayout';
import type { ExprNode } from '../../src/apps/croissant/engine/ast';

// (x + 1) * y : root '0' with children '0-0' (x + 1) and '0-1' (y);
// '0-0' has children '0-0-0' (x) and '0-0-1' (1).
const tree = {
  type: 'Operator',
  operator: '*',
  args: [
    {
      type: 'Operator',
      operator: '+',
      args: [
        { type: 'Symbol', name: 'x' },
        { type: 'Constant', value: 1 },
      ],
    },
    { type: 'Symbol', name: 'y' },
  ],
} as unknown as ExprNode;

function boxesFor(offsets: Map<string, { x: number; y: number }>) {
  const { nodes, edges } = flattenTreeRaw(buildLayout(tree), offsets, 0, 16);
  const boxes = new Map<string, NodeBox>();
  nodes.forEach(({ layout, rawX, rawY }) => boxes.set(layout.path, { x: rawX, y: rawY, height: layout.height }));
  return { boxes, edges };
}

describe('AST explorer: connectors stay attached to dragged nodes', () => {
  it('collapsing or expanding a node leaves that node where it was', () => {
    const position = (collapsed: Set<string>, offsets: Map<string, { x: number; y: number }>, path: string) => {
      const layoutNode = findLayoutNodeByPath(buildLayout(tree, '0', collapsed), path)!;
      const o = offsets.get(path) ?? { x: 0, y: 0 };
      return { x: layoutNode.x + o.x, y: layoutNode.y + o.y };
    };
    const open = new Set<string>();
    const closed = new Set(['0-0']);
    const start = new Map([['0-1', { x: 30, y: 10 }]]);
    const afterCollapse = offsetsKeepingNodeInPlace(tree, '0-0', open, closed, start);
    expect(position(closed, afterCollapse, '0-0')).toEqual(position(open, start, '0-0'));
    const afterExpand = offsetsKeepingNodeInPlace(tree, '0-0', closed, open, afterCollapse);
    expect(position(open, afterExpand, '0-0')).toEqual(position(open, start, '0-0'));
    // The rest of the tree keeps its shape: back where it started, relative to '0-0'.
    for (const p of ['0', '0-1', '0-0-0', '0-0-1']) {
      const a = position(open, afterExpand, p);
      const b = position(open, start, p);
      expect(a.x - position(open, afterExpand, '0-0').x).toBeCloseTo(b.x - position(open, start, '0-0').x);
    }
  });

  it('a collapsed node takes its hidden children with it, so they are under it when expanded', () => {
    const full = buildLayout(tree);
    const collapsed = buildLayout(tree, '0', new Set(['0-0']));
    // The visible layout no longer has the children; the full one does.
    expect(dragDrivenPaths(collapsed, '0-0')).toEqual(new Set(['0-0']));
    const moved = dragDrivenPaths(full, '0-0');
    expect(moved).toEqual(new Set(['0-0', '0-0-0', '0-0-1']));

    const before = boxesFor(new Map()).boxes;
    const after = boxesFor(new Map([...moved].map((p) => [p, { x: 120, y: 80 }]))).boxes;
    for (const child of ['0-0-0', '0-0-1']) {
      expect(after.get(child)!.x - after.get('0-0')!.x).toBeCloseTo(before.get(child)!.x - before.get('0-0')!.x);
      expect(after.get(child)!.y - after.get('0-0')!.y).toBeCloseTo(before.get(child)!.y - before.get('0-0')!.y);
    }
  });

  it('pins the dragged node and its whole subtree, and nothing for a header drag', () => {
    const root = buildLayout(tree);
    expect(dragDrivenPaths(root, '0-0')).toEqual(new Set(['0-0', '0-0-0', '0-0-1']));
    expect(dragDrivenPaths(root, '0-1')).toEqual(new Set(['0-1']));
    expect(dragDrivenPaths(root, HEADER_DRAG_PATH).size).toBe(0);
    expect(dragDrivenPaths(root, null).size).toBe(0);
  });

  it('moves the dragged subtree in the same frame, so every connector matches its pills', () => {
    const start = boxesFor(new Map());
    const displayed = new Map<string, NodeBox>();
    stepNodePositions(displayed, start.boxes, 0);

    // Drag '0-0' (and so its subtree) by (120, 80).
    const dragged = dragDrivenPaths(buildLayout(tree), '0-0');
    const offsets = new Map([...dragged].map((p) => [p, { x: 120, y: 80 }]));
    const next = boxesFor(offsets);
    stepNodePositions(displayed, next.boxes, 0, dragged);

    // Every edge drawn from the displayed boxes equals the edge computed from
    // the target layout: no part of the dragged subtree lags behind.
    next.edges.forEach((raw) => {
      const edge = edgeFromBoxes(raw, displayed);
      expect(edge).not.toBeNull();
      expect(edge!.from).toEqual(raw.fromRaw);
      expect(edge!.to).toEqual(raw.toRaw);
    });
    dragged.forEach((p) => expect(displayed.get(p)).toEqual(next.boxes.get(p)));
  });

  it('eases non-dragged nodes, and connectors follow the eased positions, not the targets', () => {
    const start = boxesFor(new Map());
    const displayed = new Map<string, NodeBox>();
    stepNodePositions(displayed, start.boxes, 0);

    // e.g. "reset layout" or an overlap push after release: '0-1' moves with no drag.
    const next = boxesFor(new Map([['0-1', { x: 50, y: 0 }]]));
    const moving = stepNodePositions(displayed, next.boxes, 1 / 60);
    expect(moving).toBe(true);

    const eased = displayed.get('0-1')!;
    expect(eased.x).toBeGreaterThan(start.boxes.get('0-1')!.x);
    expect(eased.x).toBeLessThan(next.boxes.get('0-1')!.x);

    const edge = edgeFromBoxes({ id: '0->0-1', fromPath: '0', toPath: '0-1' }, displayed)!;
    expect(edge.to).toEqual({ x: eased.x, y: eased.y + eased.height / 2 });

    // It settles exactly on the target.
    for (let i = 0; i < 120 && stepNodePositions(displayed, next.boxes, 1 / 60); i++);
    expect(displayed.get('0-1')).toEqual(next.boxes.get('0-1'));
  });

  it('places new nodes at their target and forgets removed ones', () => {
    const displayed = new Map<string, NodeBox>([['gone', { x: 1, y: 2, height: 36 }]]);
    const { boxes } = boxesFor(new Map());
    const moving = stepNodePositions(displayed, boxes, 0);
    expect(moving).toBe(false);
    expect(displayed.has('gone')).toBe(false);
    expect(displayed).toEqual(boxes);
  });

  it('flattenTreeRaw edges name their endpoint paths', () => {
    const { edges } = boxesFor(new Map());
    expect(edges.map((e) => [e.id, e.fromPath, e.toPath])).toContainEqual(['0-0->0-0-1', '0-0', '0-0-1']);
  });

  it('springs decay and are removed once settled', () => {
    const springs = new Map<string, SpringOffset>([['e', { x: 20, y: -10, vx: 0, vy: 0 }]]);
    let frames = 0;
    while (stepSprings(springs, 1 / 60) && frames < 1000) frames++;
    expect(frames).toBeLessThan(1000);
    expect(springs.size).toBe(0);
  });
});
