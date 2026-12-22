import { bench, describe } from 'vitest';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { buildGraphScene, createSceneCaches } from '../../src/apps/croissant/engine/graphScene';
import { findImplicitHoles } from '../../src/apps/croissant/engine/implicitHoles';
import type { CellItem } from '../../src/apps/croissant/hooks/useExpressions';

// Run with vitest bench --run tests/croissant/implicitHoles.bench.ts
const cells = [1, 2, 3, 4].map(r => {
  const latex = `x^2+y^2=${r*r}\\frac{x}{x}`;
  const parsed = parseExpression(null, latex);
  return { id: String(r), type: 'math', latex, mathJSON: parsed.mathJSON, visible: true, color: '#c74440', parsed } as CellItem;
});
const curves = buildGraphScene(cells, 'light', createSceneCaches()).implicitHoles;
if (curves.length !== cells.length) throw new Error('Missing implicit curves');

function frame(center: number, radius: number) {
  const view = { xMin: -radius, xMax: radius, yMin: center - radius, yMax: center + radius };
  for (const curve of curves) {
    findImplicitHoles(curve.residual, curve.constraints, view, curve.cache);
  }
}

describe('four implicit circles with holes', () => {
  let tick = 0;
  bench('small pan within the cached view', () => frame((tick++ % 10) / 100, 5));
  bench('pan across a cache boundary', () => frame(tick++ % 2 ? 0 : 2, 5));
  bench('zoom across a cache boundary', () => frame(0, tick++ % 2 ? 5 : 10));
});
