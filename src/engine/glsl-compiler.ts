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

    void main() {
      vec2 mathCoord = u_viewMin + (gl_FragCoord.xy / u_resolution) * (u_viewMax - u_viewMin);
      vec2 mathPerPixel = (u_viewMax - u_viewMin) / u_resolution;
      float pixelSize = max(mathPerPixel.x, mathPerPixel.y);
      float thickness = pixelSize * 2.5;

      vec4 finalColor = vec4(1.0, 1.0, 1.0, 1.0); // White background
      float d;
      float alpha;

      // Dynamic Grid Lines
      vec2 scaledCoord = mathCoord / u_gridStep;
      vec2 gridDist = abs(fract(scaledCoord + 0.5) - 0.5) * u_gridStep;

      // Minor Grid (Light gray, thinner)
      float gridThickness = pixelSize * 1.0;
      if (gridDist.x < gridThickness || gridDist.y < gridThickness) {
        finalColor = vec4(0.9, 0.9, 0.9, 1.0);
      }

      // Major Axes (Dark gray, slightly thinner)
      float axisThickness = pixelSize * 1.5;
      if (abs(mathCoord.x) < axisThickness || abs(mathCoord.y) < axisThickness) {
        finalColor = vec4(0.3, 0.3, 0.3, 1.0);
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
