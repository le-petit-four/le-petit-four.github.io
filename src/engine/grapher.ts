import { parse } from 'mathjs';
import { drawGridAndAxes } from './grid';
import { drawVector, drawVectorField, drawTransformedGrid, plotExplicitY, plotExplicitX, plotImplicit } from './plotters';

export interface Viewport {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface GraphExpression {
  id: string;
  mathjsString?: string;
  evalString?: string;
  plotType?: 'explicit-y' | 'explicit-x' | 'implicit';
  color: string;
  visible: boolean;
  isMatrix?: boolean;
}

// Simple compilation cache to avoid re-parsing mathjs strings every frame
const compileCache = new Map<string, any>();

function getCompiledExpression(mathjsString: string) {
  if (compileCache.has(mathjsString)) {
    return compileCache.get(mathjsString);
  }

  try {
    const compiled = parse(mathjsString).compile();
    compileCache.set(mathjsString, compiled);
    // Keep cache size manageable
    if (compileCache.size > 100) {
      const firstKey = compileCache.keys().next().value;
      if (firstKey) compileCache.delete(firstKey);
    }
    return compiled;
  } catch {
    compileCache.set(mathjsString, null);
    return null;
  }
}

export function drawGraph(
  canvas: HTMLCanvasElement,
  expressions: GraphExpression[],
  viewport: Viewport,
  animatingMatrixId: string | null = null,
  animatingMatrixProgress: number = 0
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let { minX, maxX, minY, maxY } = viewport;

  // Enforce isometric scaling (1:1 aspect ratio)
  const canvasRatio = canvas.width / canvas.height;
  const viewWidth = maxX - minX;
  const viewHeight = maxY - minY;
  const viewRatio = viewWidth / viewHeight;

  if (viewRatio > canvasRatio) {
    const targetHeight = viewWidth / canvasRatio;
    const diff = (targetHeight - viewHeight) / 2;
    minY -= diff;
    maxY += diff;
  } else if (viewRatio < canvasRatio) {
    const targetWidth = viewHeight * canvasRatio;
    const diff = (targetWidth - viewWidth) / 2;
    minX -= diff;
    maxX += diff;
  }

  const scaleX = canvas.width / (maxX - minX);
  const scaleY = canvas.height / (maxY - minY);
  const originX = -minX * scaleX;
  const originY = maxY * scaleY; // y is inverted

  const width = canvas.width;
  const height = canvas.height;

  ctx.clearRect(0, 0, width, height);

  drawGridAndAxes(ctx, width, height, minX, maxX, minY, maxY, scaleX, scaleY, originX, originY);

  const mapY = (y: number) => originY - y * scaleY;

  for (const expr of expressions) {
    if (!expr.visible || !expr.evalString || !expr.evalString.trim()) continue;

    ctx.strokeStyle = expr.color;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';

    // Using our cached compiler
    const compiled = getCompiledExpression(expr.evalString);
    if (!compiled) continue;

    try {
      // Determine type of expression by evaluating at a test point for matrices/vectors
      let testVal;
      try {
        const rawVal = compiled.evaluate({ x: 1, y: 1, e: Math.E, pi: Math.PI });
        testVal = rawVal && rawVal.toArray ? rawVal.toArray() : rawVal;
      } catch {
        // Quiet fail for equations that return boolean or fail at (1,1)
      }

      if (Array.isArray(testVal)) {
        if (testVal.length === 2 && typeof testVal[0] === 'number') {
          // It's a 2D Vector
          const rawVal2 = compiled.evaluate({ x: 2, y: 2, e: Math.E, pi: Math.PI });
          const testVal2 = rawVal2 && rawVal2.toArray ? rawVal2.toArray() : rawVal2;

          if (testVal[0] === testVal2[0] && testVal[1] === testVal2[1]) {
            drawVector(ctx, testVal[0], testVal[1], scaleX, scaleY, originX, originY, expr.color);
          } else {
            drawVectorField(ctx, compiled, scaleX, scaleY, originX, originY, minX, maxX, minY, maxY, expr.color);
          }
          continue;
        } else if (testVal.length === 2 && Array.isArray(testVal[0]) && testVal[0].length === 2) {
          // 2x2 Matrix -> Draw Transformed Grid
          let displayMatrix = testVal;
          if (expr.id && expr.id === animatingMatrixId) {
            const t = easeInOutCubic(animatingMatrixProgress);
            displayMatrix = [
              [1 + (testVal[0][0] - 1) * t, (testVal[0][1] - 0) * t],
              [(testVal[1][0] - 0) * t, 1 + (testVal[1][1] - 1) * t]
            ];
          }
          const rangeX = maxX - minX;
          const magnitude = Math.pow(10, Math.floor(Math.log10(rangeX / 10)));
          let gridStep = magnitude;
          if (rangeX / gridStep > 40) gridStep *= 5;
          else if (rangeX / gridStep > 20) gridStep *= 2;

          drawTransformedGrid(ctx, displayMatrix, scaleX, scaleY, originX, originY, minX, maxX, minY, maxY, expr.color, gridStep);
          continue;
        }
      }

      const plotType = expr.plotType || 'explicit-y';

      ctx.beginPath();
      if (plotType === 'explicit-y') {
        plotExplicitY(ctx, compiled, width, height, minX, maxX, mapY);
      } else if (plotType === 'explicit-x') {
        plotExplicitX(ctx, compiled, width, height, minY, maxY, scaleX, originX);
      } else if (plotType === 'implicit') {
        plotImplicit(ctx, compiled, width, height, minX, maxX, minY, maxY);
      }

      ctx.stroke();
    } catch {
      // Quiet fail if expression is invalid during typing
    }
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
