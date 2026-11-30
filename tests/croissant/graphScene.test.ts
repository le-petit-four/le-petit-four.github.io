import { describe, it, expect } from 'vitest';
import { buildGraphScene, createSceneCaches } from '../../src/apps/croissant/engine/graphScene';
import { generateFragmentShader } from '../../src/apps/croissant/engine/glsl-compiler';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import type { CellItem } from '../../src/apps/croissant/hooks/useExpressions';

function mathCell(id: string, latex: string, extra: Partial<CellItem> = {}): CellItem {
  const parsed = parseExpression(null, latex);
  return {
    id, type: 'math', latex, mathJSON: parsed.mathJSON, visible: true, color: '#c74440',
    mathjsString: parsed.mathjsString, evalString: parsed.evalString, plotType: parsed.plotType,
    isMatrix: parsed.isMatrix, isVector: parsed.isVector, parsed, ...extra,
  } as CellItem;
}

describe('B2: shader source is stable across unrelated edits', () => {
  const circle = mathCell('c', 'x^2+y^2=9');
  const line = mathCell('l', 'y = 2x');
  const note = (content: string): CellItem => ({ id: 'n', type: 'text', content, visible: true });

  it('editing a text note does not change the fragment shader source', () => {
    const caches = createSceneCaches();
    const a = buildGraphScene([circle, line, note('a')], 'dark', caches);
    const b = buildGraphScene([circle, line, note('ab')], 'dark', caches);
    expect(generateFragmentShader(b.glslCompiled)).toBe(generateFragmentShader(a.glslCompiled));
  });

  it('hiding an explicit curve does not change the shader source', () => {
    const caches = createSceneCaches();
    const a = buildGraphScene([circle, line], 'dark', caches);
    const b = buildGraphScene([circle, { ...line, visible: false } as CellItem], 'dark', caches);
    expect(generateFragmentShader(b.glslCompiled)).toBe(generateFragmentShader(a.glslCompiled));
    expect(b.cpuExplicit).toHaveLength(0);
  });

  it('reuses compiled mathjs functions and cached parses across rebuilds', () => {
    const caches = createSceneCaches();
    const bare = { ...line, parsed: undefined } as CellItem; // e.g. a seeded default cell
    const a = buildGraphScene([bare], 'dark', caches);
    const b = buildGraphScene([bare, note('x')], 'dark', caches);
    expect(b.cpuExplicit[0].evaluate).toBe(a.cpuExplicit[0].evaluate);
    expect(caches.parse.size).toBe(1);
  });
});

describe('B3: undrawable implicit curves are reported per cell', () => {
  it('leaves a cell that cannot be compiled out and keeps the others', () => {
    const scene = buildGraphScene([mathCell('bad', 'ax = y^2'), mathCell('ok', 'x^2+y^2=4')], 'dark', createSceneCaches());
    // An unknown constant is now caught at parse time (the cell shows
    // "Unknown constant a"), so it never reaches the GLSL compiler.
    expect(scene.glslErrors.bad).toBeUndefined();
    expect(scene.glslCompiled.map((g) => g.id)).toEqual(['ok']);
  });
});
