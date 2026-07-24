import type { ManifoldNode } from './ast';

export class GLSLCompileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GLSLCompileError';
  }
}

/**
 * Compiles a Manifold AST Node into a valid GLSL float expression string.
 * @param node The AST node
 * @param varPrefix The prefix for x and y variables (e.g. 'mathCoord')
 */
export function compileToGLSL(node: ManifoldNode, varPrefix: string = 'mathCoord'): string {
  switch (node.type) {
    case 'Constant':
      return Number.isInteger(node.value) ? `${node.value}.0` : `${node.value}`;

    case 'Symbol':
      if (node.name === 'x') return `${varPrefix}.x`;
      if (node.name === 'y') return `${varPrefix}.y`;
      if (node.name === 'pi' || node.name === 'PI') return '3.14159265359';
      if (node.name === 'e' || node.name === 'E') return '2.71828182846';

      // If it's an unrecognized symbol (e.g. 'a', 'b'), throw so it doesn't draw everywhere
      throw new GLSLCompileError(`Unrecognized symbol: ${node.name}`);

    case 'Operator':
      if (node.operator === '+') {
        if (node.args.length === 1) return `(+${compileToGLSL(node.args[0], varPrefix)})`;
        return `(${compileToGLSL(node.args[0], varPrefix)} + ${compileToGLSL(node.args[1], varPrefix)})`;
      }
      if (node.operator === '-') {
        if (node.args.length === 1) return `(-${compileToGLSL(node.args[0], varPrefix)})`;
        return `(${compileToGLSL(node.args[0], varPrefix)} - ${compileToGLSL(node.args[1], varPrefix)})`;
      }
      if (node.operator === '*') return `(${compileToGLSL(node.args[0], varPrefix)} * ${compileToGLSL(node.args[1], varPrefix)})`;
      if (node.operator === '/') return `(${compileToGLSL(node.args[0], varPrefix)} / ${compileToGLSL(node.args[1], varPrefix)})`;
      if (node.operator === '^') {
        const baseGLSL = compileToGLSL(node.args[0], varPrefix);
        const expGLSL = compileToGLSL(node.args[1], varPrefix);
        if (node.args[1].type === 'Constant' && Number.isInteger(node.args[1].value)) {
          const expVal = node.args[1].value;
          if (expVal % 2 !== 0) {
            return `(sign(${baseGLSL}) * pow(abs(${baseGLSL}), ${expGLSL}))`;
          }
        }
        return `pow(abs(${baseGLSL}), ${expGLSL})`;
      }
      throw new GLSLCompileError(`Unsupported operator: ${node.operator}`);

    case 'Function':
      const fnName = node.fn.toLowerCase();
      if (fnName === 'log') {
        const valGLSL = compileToGLSL(node.args[0], varPrefix);
        if (node.args.length >= 2) {
          const baseGLSL = compileToGLSL(node.args[1], varPrefix);
          return `(log(${valGLSL}) / log(${baseGLSL}))`;
        }
        return `log(${valGLSL})`;
      }
      if (fnName === 'ln') return `log(${compileToGLSL(node.args[0], varPrefix)})`;
      if (fnName === 'log10') return `(log(${compileToGLSL(node.args[0], varPrefix)}) / log(10.0))`;
      if (['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'abs', 'sqrt', 'exp', 'floor', 'ceil', 'round'].includes(fnName)) {
        return `${fnName}(${compileToGLSL(node.args[0], varPrefix)})`;
      }
      throw new GLSLCompileError(`Unsupported function: ${node.fn}`);

    case 'Equation':
      return `(${compileToGLSL(node.left, varPrefix)} - ${compileToGLSL(node.right, varPrefix)})`;

    case 'Assignment':
      const leftSymbol = { type: 'Symbol', name: node.name } as const;
      return `(${compileToGLSL(leftSymbol, varPrefix)} - ${compileToGLSL(node.value, varPrefix)})`;

    case 'Matrix':
      throw new GLSLCompileError('Matrices cannot be compiled to standard GLSL floats.');

    default:
      throw new GLSLCompileError(`Unsupported node type: ${(node as any).type}`);
  }
}

export interface CompiledExpression {
  id: string;
  glsl: string;
  color: [number, number, number];
}

/**
 * Generates the full fragment shader string.
 */
export function generateFragmentShader(compiledExpressions: CompiledExpression[]): string {
  let shaderCode = `
    precision highp float;

    uniform vec2 u_resolution;
    uniform vec2 u_viewMin;
    uniform vec2 u_viewMax;
    uniform float u_gridStep;
    uniform float u_dpr;
    uniform vec3 u_bgColor;
    uniform vec3 u_gridColor;
    uniform vec3 u_axisColor;
    uniform float u_gridOpacity;
    uniform float u_showMajor;
    uniform float u_showMinor;

    void main() {
      vec2 mathCoord = u_viewMin + (gl_FragCoord.xy / u_resolution) * (u_viewMax - u_viewMin);
      vec2 mathPerPixel = (u_viewMax - u_viewMin) / u_resolution;
      float pixelSize = max(mathPerPixel.x, mathPerPixel.y);
      float thickness = pixelSize * 2.5;

      vec4 finalColor = vec4(u_bgColor, 1.0);
      float d;
      float alpha;

      float halfPixel = pixelSize * 0.75;

      // 1. Major Grid Lines (at u_gridStep)
      float majorAlpha = 0.0;
      if (u_showMajor > 0.5) {
        vec2 scaledMajor = mathCoord / u_gridStep;
        vec2 gridDistMajor = abs(fract(scaledMajor + 0.5) - 0.5) * u_gridStep;
        float distMajor = min(gridDistMajor.x, gridDistMajor.y);
        float majorThickness = pixelSize * 1.2;
        majorAlpha = (1.0 - smoothstep(majorThickness - halfPixel, majorThickness + halfPixel, distMajor)) * clamp(u_gridOpacity, 0.0, 1.0);
      }

      // 2. Minor Grid Lines (at 1/4x u_gridStep)
      float minorAlpha = 0.0;
      if (u_showMinor > 0.5) {
        float minorStep = u_gridStep * 0.25;
        vec2 scaledMinor = mathCoord / minorStep;
        vec2 gridDistMinor = abs(fract(scaledMinor + 0.5) - 0.5) * minorStep;
        float distMinor = min(gridDistMinor.x, gridDistMinor.y);
        float minorThickness = pixelSize * 0.85;
        float minorOpacity = u_gridOpacity * 0.35;
        minorAlpha = (1.0 - smoothstep(minorThickness - halfPixel, minorThickness + halfPixel, distMinor)) * clamp(minorOpacity, 0.0, 1.0);
      }

      float combinedGridAlpha = max(majorAlpha, minorAlpha);
      if (combinedGridAlpha > 0.0) {
        finalColor = vec4(mix(finalColor.rgb, u_gridColor, combinedGridAlpha), 1.0);
      }

      // Major Axes
      float axisThickness = pixelSize * 1.5;
      if (abs(mathCoord.x) < axisThickness || abs(mathCoord.y) < axisThickness) {
        finalColor = vec4(u_axisColor, 1.0);
      }
  `;

  for (const expr of compiledExpressions) {
    shaderCode += `
    {
      d = abs(${expr.glsl});
      if (d < thickness) {
        alpha = smoothstep(thickness, thickness * 0.5, d);
        vec4 exprColor = vec4(${expr.color[0].toFixed(3)}, ${expr.color[1].toFixed(3)}, ${expr.color[2].toFixed(3)}, alpha);
        finalColor = vec4(mix(finalColor.rgb, exprColor.rgb, exprColor.a), 1.0);
      }
    }
    `;
  }

  shaderCode += `
      gl_FragColor = finalColor;
    }
  `;

  return shaderCode;
}
