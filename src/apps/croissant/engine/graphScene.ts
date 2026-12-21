import { compile } from './mathjsInstance';
import type { EvalFunction } from 'mathjs';
import type { CellItem, MathCellItem } from '../hooks/useExpressions';
import { parseExpression, type ParseResult } from './evaluator';
import { compileToGLSL, IMPLICIT_GLSL_VAR, type CompiledExpression } from './glsl-compiler';
import type { EngineMessage } from './engineMessage';
import type { DomainConstraint } from './algebra';
import { resolveVisibleColor } from './colorUtils';

export interface SceneVector {
  id: string;
  evaluate: EvalFunction;
  color: string;
  isConstantVector?: boolean;
  constantVectorValue?: [number, number];
  vectorRenderMode?: MathCellItem['vectorRenderMode'];
  vectorLengthScale?: number;
  vectorColorMode?: MathCellItem['vectorColorMode'];
  vectorLengthMode?: MathCellItem['vectorLengthMode'];
  vectorNormalize?: boolean;
}

export interface SceneMatrix {
  id: string;
  matrix: number[][];
  color: string;
}

export interface SceneExplicit {
  id: string;
  evaluate: EvalFunction;
  color: string;
  type: 'explicit-y' | 'explicit-x';
  domainConstraints?: DomainConstraint[];
}

export interface GraphScene {
  glslCompiled: CompiledExpression[];
  /** Cells whose implicit equation could not be compiled to GLSL, with the reason. */
  glslErrors: Record<string, EngineMessage>;
  cpuVectors: SceneVector[];
  cpuMatrices: SceneMatrix[];
  cpuExplicit: SceneExplicit[];
}

/**
 * Caches that survive across renders so an edit to one cell (or to a text
 * note) does not re-parse or recompile every other cell.
 */
export interface SceneCaches {
  parse: Map<string, { latex: string; mathJSON: unknown; result: ParseResult }>;
  compiled: Map<string, EvalFunction>;
}

export function createSceneCaches(): SceneCaches {
  return { parse: new Map(), compiled: new Map() };
}

function hexToRgb(hex: string): [number, number, number] {
  let hexCode = hex.replace('#', '');
  if (hexCode.length === 3) hexCode = hexCode[0] + hexCode[0] + hexCode[1] + hexCode[1] + hexCode[2] + hexCode[2];
  const num = parseInt(hexCode, 16);
  return [(num >> 16) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function getParse(e: MathCellItem, caches: SceneCaches): ParseResult {
  // Prefer the parse result already stored on the cell by useExpressions.
  if (e.parsed) return e.parsed;
  const cached = caches.parse.get(e.id);
  if (cached && cached.latex === e.latex && cached.mathJSON === e.mathJSON) return cached.result;
  const result = parseExpression(e.mathJSON, e.latex);
  caches.parse.set(e.id, { latex: e.latex, mathJSON: e.mathJSON, result });
  return result;
}

function getCompiled(expr: string, caches: SceneCaches): EvalFunction {
  let fn = caches.compiled.get(expr);
  if (!fn) {
    fn = compile(expr);
    caches.compiled.set(expr, fn);
  }
  return fn;
}

export function buildGraphScene(expressions: CellItem[], theme: string | undefined, caches: SceneCaches): GraphScene {
  const scene: GraphScene = { glslCompiled: [], glslErrors: {}, cpuVectors: [], cpuMatrices: [], cpuExplicit: [] };

  for (const e of expressions) {
    if (e.type !== 'math') continue;
    if (!e.visible || e.error || (!e.mathJSON && !e.latex)) continue;
    if (e.mathJSON === 'Nothing' || (Array.isArray(e.mathJSON) && (e.mathJSON.length === 0 || e.mathJSON[0] === 'Nothing'))) continue;

    const parsed = getParse(e, caches);
    if (parsed.error || parsed.displayOnly || !parsed.node) continue;

    const itemColor = resolveVisibleColor(e.color, theme);

    if (parsed.isMatrix && parsed.mathjsString) {
      // A drawn matrix reads neither x nor y; evaluate it without them and
      // skip it unless all four entries are finite real numbers.
      try {
        const rawRes = getCompiled(parsed.mathjsString, caches).evaluate({ e: Math.E, pi: Math.PI });
        const val = rawRes && typeof rawRes.toArray === 'function' ? rawRes.toArray() : rawRes;
        const isFinite2x2 = Array.isArray(val) && val.length === 2 && val.every((row: unknown) =>
          Array.isArray(row) && row.length === 2 && row.every((v) => typeof v === 'number' && Number.isFinite(v)));
        if (isFinite2x2) scene.cpuMatrices.push({ id: e.id, matrix: val, color: itemColor });
      } catch {
        /* ignore invalid mathjs */
      }
    } else if (parsed.isVector && parsed.mathjsString) {
      try {
        scene.cpuVectors.push({
          id: e.id,
          evaluate: getCompiled(parsed.mathjsString, caches),
          color: itemColor,
          isConstantVector: parsed.isConstantVector,
          constantVectorValue: parsed.constantVectorValue,
          vectorRenderMode: e.vectorRenderMode,
          vectorLengthScale: e.vectorLengthScale,
          vectorColorMode: e.vectorColorMode,
          vectorLengthMode: e.vectorLengthMode,
          vectorNormalize: e.vectorNormalize,
        });
      } catch {
        /* ignore */
      }
    } else if (parsed.plotType === 'explicit-y' || parsed.plotType === 'explicit-x') {
      try {
        scene.cpuExplicit.push({
          id: e.id,
          evaluate: getCompiled(parsed.evalString || parsed.mathjsString || '', caches),
          color: itemColor,
          type: parsed.plotType,
          domainConstraints: parsed.domainConstraints,
        });
      } catch {
        /* ignore */
      }
    } else {
      try {
        // Compile the simplified residual F (positive factors canceled), not the raw equation.
        const glsl = compileToGLSL(parsed.implicitNode ?? parsed.node, IMPLICIT_GLSL_VAR);
        scene.glslCompiled.push({ id: e.id, glsl, color: hexToRgb(itemColor) });
      } catch (err) {
        scene.glslErrors[e.id] = { code: 'gpu', detail: err instanceof Error ? err.message : String(err) };
      }
    }
  }

  // Drop cache entries for cells that no longer exist.
  const liveIds = new Set(expressions.map((e) => e.id));
  for (const id of caches.parse.keys()) if (!liveIds.has(id)) caches.parse.delete(id);
  if (caches.compiled.size > 500) caches.compiled.clear();

  return scene;
}
