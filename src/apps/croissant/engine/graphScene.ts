import { compile } from './mathjsInstance';
import type { EvalFunction } from 'mathjs';
import type { CellItem, MathCellItem } from '../hooks/useExpressions';
import { parseExpression, type ParseResult } from './evaluator';
import { parse } from './mathjsInstance';
import { compileToGLSL, GLSL_UNDEFINED, IMPLICIT_GLSL_VAR, type CompiledExpression } from './glsl-compiler';
import type { EngineMessage } from './engineMessage';
import { domainPredicate, type DomainConstraint } from './algebra';
import { convertMathJsToExpr } from './evaluator';
import { resolveVisibleColor } from './colorUtils';
import type { HoleCache } from './implicitHoles';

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
  /** False where a domain constraint fails; absent when there is none. */
  isDefined?: (x: number, y: number) => boolean;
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
  /** False where a domain constraint fails; absent when there is none. */
  isDefined?: (x: number, y: number) => boolean;
}

/** An implicit curve that excludes isolated values of x or y, where the overlay marks holes. */
export interface SceneImplicitHoles {
  id: string;
  /** The residual F(x, y) on the CPU; NaN where it is undefined. */
  residual: (x: number, y: number) => number;
  constraints: DomainConstraint[];
  color: string;
  /** Holes found so far, kept between frames. */
  cache: HoleCache;
}

export interface GraphScene {
  glslCompiled: CompiledExpression[];
  /** Cells whose implicit equation could not be compiled to GLSL, with the reason. */
  glslErrors: Record<string, EngineMessage>;
  cpuVectors: SceneVector[];
  cpuMatrices: SceneMatrix[];
  cpuExplicit: SceneExplicit[];
  /** The shader cannot mark a removable discontinuity, so these are found on the CPU. */
  implicitHoles: SceneImplicitHoles[];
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

/**
 * GLSL condition that holds where a constraint is satisfied. A tested
 * expression that is itself undefined somewhere needs no check here: its own
 * operations have constraints too.
 */
function glslConstraintCondition(c: DomainConstraint): string {
  const t = compileToGLSL(convertMathJsToExpr(parse(c.testedMathJS)), IMPLICIT_GLSL_VAR);
  if (c.type === 'real-power' && c.exponentMathJS) {
    const exponent = compileToGLSL(convertMathJsToExpr(parse(c.exponentMathJS)), IMPLICIT_GLSL_VAR);
    return `realPowerDomain(${t}, ${exponent})`;
  }
  return `((${t}) ${c.type === 'non-zero' ? '!=' : c.type === 'strictly-positive' ? '>' : '>='} 0.0)`;
}

/**
 * Wraps a compiled residual so it is GLSL_UNDEFINED wherever a constraint
 * fails. The sentinels inside the residual are not enough: arithmetic can turn
 * one into an ordinary number (`1 / m_sqrt(x)`, `sin(m_sqrt(x))`). Out here it
 * is constant over the failing region, and at the region's edge the second
 * difference is about twice the gradient, so the shader skips those pixels.
 */
export function guardResidualGLSL(residualGlsl: string, constraints: readonly DomainConstraint[] | undefined): string {
  if (!constraints || constraints.length === 0) return residualGlsl;
  const condition = constraints.map(glslConstraintCondition).join(' && ');
  return `((${condition}) ? (${residualGlsl}) : ${GLSL_UNDEFINED})`;
}

export function buildGraphScene(expressions: CellItem[], theme: string | undefined, caches: SceneCaches): GraphScene {
  const scene: GraphScene = { glslCompiled: [], glslErrors: {}, cpuVectors: [], cpuMatrices: [], cpuExplicit: [], implicitHoles: [] };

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
          isDefined: domainPredicate(parsed.domainConstraints, (expr) => getCompiled(expr, caches)),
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
          isDefined: domainPredicate(parsed.domainConstraints, (expr) => getCompiled(expr, caches)),
        });
      } catch {
        /* ignore */
      }
    } else {
      try {
        // Compile the simplified residual F (positive factors canceled), not the raw equation.
        // The domain is that of the equation as typed, tested in the shader.
        const glsl = guardResidualGLSL(compileToGLSL(parsed.implicitNode ?? parsed.node, IMPLICIT_GLSL_VAR), parsed.domainConstraints);
        scene.glslCompiled.push({ id: e.id, glsl, color: hexToRgb(itemColor) });
        const holeConstraints = (parsed.domainConstraints ?? []).filter((c) => c.forbiddenValue !== undefined);
        if (holeConstraints.length > 0 && parsed.evalString) {
          const compiled = getCompiled(parsed.evalString, caches);
          // The shader tests every constraint; so must the hole search,
          // or it marks points where nothing is drawn.
          const isDefined = domainPredicate(parsed.domainConstraints, (expr) => getCompiled(expr, caches));
          const residual = (x: number, y: number) => {
            if (isDefined && !isDefined(x, y)) return NaN;
            try {
              const v = compiled.evaluate({ x, y, e: Math.E, pi: Math.PI, tau: 2 * Math.PI });
              return typeof v === 'number' ? v : NaN;
            } catch {
              return NaN;
            }
          };
          scene.implicitHoles.push({ id: e.id, residual, constraints: holeConstraints, color: itemColor, cache: new Map() });
        }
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
