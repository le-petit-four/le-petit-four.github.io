import { describe, it, expect } from 'vitest';
import { compile } from '../../src/apps/croissant/engine/mathjsInstance';
import { parseExpression, parseLatexToMathJSON } from '../../src/apps/croissant/engine/evaluator';
import { compileToGLSL, generateFragmentShader } from '../../src/apps/croissant/engine/glsl-compiler';

const parseOk = (latex: string) => {
  const res = parseExpression(null, latex);
  expect(res.error, latex).toBeUndefined();
  return res;
};
const evalAt = (latex: string, x: number): number =>
  Number(compile(parseOk(latex).evalString!).evaluate({ x }));
const glsl = (latex: string) => {
  const res = parseOk(latex);
  return compileToGLSL(res.implicitNode ?? res.node, 'p');
};

describe('x!=y is a factorial, not "not equal"', () => {
  it('parses x!=y as x! = y', () => {
    expect(parseLatexToMathJSON('x!=y')).toEqual(['Equal', ['Factorial', 'x'], 'y']);
    expect(evalAt('y=x!=2', 3)).toBe(6);
  });

  it('still reports a real \\ne as not drawable, with a readable message', () => {
    expect(parseExpression(null, 'x\\ne y').error).toBe('Inequalities (≠) are not drawn');
  });
});

describe('odd roots of negative numbers are real on the CPU', () => {
  it('evaluates the cube root of a negative number', () => {
    expect(evalAt('y=\\sqrt[3]{x}', -8)).toBeCloseTo(-2, 12);
    expect(evalAt('y=x^{1/3}', -27)).toBeCloseTo(-3, 12);
    expect(evalAt('y=x^{\\frac{2}{3}}', -8)).toBeCloseTo(4, 12);
    expect(evalAt('y=\\sqrt[5]{x}', -32)).toBeCloseTo(-2, 12);
  });

  it('leaves even roots of negative numbers undefined', () => {
    expect(Number.isFinite(evalAt('y=\\sqrt[4]{x}', -16))).toBe(false);
  });

  it('compiles odd roots to the same sign-preserving GLSL', () => {
    expect(glsl('y^3=\\sqrt[3]{x}')).toContain('(sign(p.x) * pow(abs(p.x), 1.0 / 3.0))');
  });
});

describe('Binomial, double factorial and sinc', () => {
  it('evaluates binom(x, k) as a polynomial for integer k', () => {
    expect(evalAt('y=\\binom{x}{2}', 5)).toBe(10);
    expect(evalAt('y=\\binom{x}{2}', -1)).toBe(1); // (-1)(-2)/2, no gamma pole
    expect(evalAt('y=\\binom{x}{0}', 3)).toBe(1);
  });

  it('evaluates x!! on integers and between them', () => {
    expect(evalAt('y=x!!', 5)).toBeCloseTo(15, 9);
    expect(evalAt('y=x!!', 6)).toBeCloseTo(48, 9);
    expect(evalAt('y=x!!', 0)).toBeCloseTo(1, 9);
    expect(Number.isFinite(evalAt('y=x!!', 2.5))).toBe(true);
  });

  it('evaluates sinc continuously through 0', () => {
    expect(evalAt('y=\\operatorname{sinc}(x)', 0)).toBe(1);
    expect(evalAt('y=\\operatorname{sinc}(x)', Math.PI)).toBeCloseTo(0, 12);
  });

  it('compiles all three to GLSL', () => {
    expect(glsl('y=\\binom{x}{2}')).not.toContain('gamma');
    expect(glsl('y=x!!')).toContain('m_gamma');
    expect(glsl('y=\\operatorname{sinc}(x)')).toContain('m_sinc(p.x)');
    expect(generateFragmentShader([{ id: 'a', glsl: 'p.x', color: [1, 1, 1] }])).toContain('float m_sinc(float x)');
  });
});

describe('erf and arccot are functions, not products', () => {
  it('evaluates them with and without brackets', () => {
    expect(evalAt('y=\\operatorname{erf}(x)', 1)).toBeCloseTo(0.8427007929, 9);
    expect(evalAt('y=\\operatorname{erf}(2x)^2', 0.5)).toBeCloseTo(0.8427007929 ** 2, 9);
    expect(evalAt('y=\\operatorname{erf}x', 1)).toBeCloseTo(0.8427007929, 9);
    expect(evalAt('y=\\operatorname{erfc}(x)', 1)).toBeCloseTo(1 - 0.8427007929, 9);
    expect(evalAt('y=\\operatorname{arccot}(x)', 1)).toBeCloseTo(Math.PI / 4, 12);
    expect(evalAt('y=\\operatorname{arccot}x', 1)).toBeCloseTo(Math.PI / 4, 12);
  });

  it('compiles them to GLSL', () => {
    expect(glsl('y=\\operatorname{erf}(x)')).toContain('m_erf(p.x)');
    expect(glsl('y=\\operatorname{arccot}(x)')).toContain('m_acot(p.x)');
  });
});

describe('out-of-domain input is undefined in both back ends', () => {
  it('uses domain-checked GLSL helpers', () => {
    expect(glsl('y=\\sqrt{x}')).toContain('m_sqrt(p.x)');
    expect(glsl('y=\\ln(x)')).toContain('m_log(p.x)');
    expect(glsl('y=\\arcsin(x)')).toContain('m_asin(p.x)');
    expect(glsl('y=\\operatorname{mod}(x,0)')).toContain('m_mod(p.x, 0.0)');
    const src = generateFragmentShader([{ id: 'a', glsl: 'p.x', color: [1, 1, 1] }]);
    expect(src).toMatch(/float m_sqrt\(float x\) \{ return x >= 0\.0 \? sqrt\(x\) : 1e30; \}/);
    expect(src).toMatch(/float m_mod\(float x, float y\) \{ return y == 0\.0 \? x : mod\(x, y\); \}/);
  });

  it('matches mathjs mod(x, 0) = x', () => {
    expect(evalAt('y=\\operatorname{mod}(x,0)', 2.5)).toBe(2.5);
  });
});

// JS port of the implicit-curve pixel test in generateFragmentShader: the
// alpha of one device pixel at (cx, cy), mathPerPixel apart, dpr 2.
function curveAlpha(F: (x: number, y: number) => number, cx: number, cy: number, mpp: number): number {
  const half = 2.5, aa = 1;
  const f0 = F(cx, cy), fxp = F(cx + mpp, cy), fxm = F(cx - mpp, cy), fyp = F(cx, cy + mpp), fym = F(cx, cy - mpp);
  const gx = (fxp - fxm) / 2, gy = (fyp - fym) / 2;
  const gm = Math.max(Math.abs(gx), Math.abs(gy));
  const g = gm > 0 ? gm * Math.hypot(gx / gm, gy / gm) : 0;
  const kx = fxp + fxm - 2 * f0, ky = fyp + fym - 2 * f0;
  const curv = Math.max(Math.abs(kx), Math.abs(ky));
  if (!(g > 0)) return 0;
  const nx = gx / g, ny = gy / g;
  const q = (f0 / g) * ((kx * nx * nx + ky * ny * ny) / g);
  if (!(curv < g && q < 1)) return 0;
  const d = Math.abs(f0) / g / (1 - Math.max(q, 0));
  if (!(d < half + aa)) return 0;
  const t = Math.min(1, Math.max(0, (d - (half - aa)) / (2 * aa)));
  return 1 - t * t * (3 - 2 * t);
}

/** Number of pixels drawn along a line through (cx, cy) in direction (dx, dy). */
function drawnAcross(F: (x: number, y: number) => number, cx: number, cy: number, dx: number, dy: number, mpp: number): number {
  let n = 0;
  for (let i = -40; i <= 40; i++) if (curveAlpha(F, cx + i * dx * mpp, cy + i * dy * mpp, mpp) > 0.5) n++;
  return n;
}

describe('implicit curve width (shader pixel test)', () => {
  const mpp = 0.006;

  it('draws a curve the usual width where F has a repeated factor', () => {
    // The heart from the "Implicit curves" sample. At (-9, -6) the gradient
    // of F vanishes and F behaves like the cube of the distance to the curve.
    const heart = (x: number, y: number) => {
      const u = x + 6, v = y + 6;
      return (u * u + v * v - 9) ** 3 - 3 * u * u * v ** 3;
    };
    // A plain circle for the reference width.
    const circle = (x: number, y: number) => x * x + y * y - 9;
    const reference = drawnAcross(circle, 3, 0, 1, 0, mpp);
    // Measure 0.1 units above the singular point, along x (across the curve).
    expect(drawnAcross(heart, -9 + 0.05, -6 + 0.1, 1, 0, mpp)).toBeLessThanOrEqual(reference + 2);
    expect(reference).toBeGreaterThanOrEqual(4);
  });

  it('draws nothing beside a pole', () => {
    // F = 1/(y + 2) + x/100 has no zero near (0, -2), only a pole. The old
    // |F| / |grad F| test drew a faint line a couple of pixels either side.
    const pole = (x: number, y: number) => 1 / (y + 2) + x / 100;
    expect(drawnAcross(pole, 0, -2 + mpp / 3, 0, 1, mpp)).toBe(0);
  });

  it('draws nothing at a critical point of F away from the curve', () => {
    // The folium x^3 + y^3 = 9xy: grad F = 0 at (3, 3), where F = -27.
    const folium = (x: number, y: number) => x ** 3 + y ** 3 - 9 * x * y;
    expect(drawnAcross(folium, 3 + mpp / 3, 3, 1, 0, mpp)).toBe(0);
    expect(drawnAcross(folium, 3, 3 + mpp / 3, 0, 1, mpp)).toBe(0);
  });

  it('still draws nothing across a jump', () => {
    const step = (x: number) => Math.floor(x) - 2.3;
    expect(drawnAcross(step, 3 + mpp / 3, 0, 1, 0, mpp)).toBe(0);
  });
});
