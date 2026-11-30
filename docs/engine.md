# Croissant Graphing Engine Implementation & Logic

The Croissant mathematical engine powers 2D math plotting. It uses a **Dual Rendering Pipeline**: a WebGL fragment shader draws the grid, axes and implicit curves, and a Canvas 2D overlay draws explicit curves, vectors and matrix grids. Each kind of curve has exactly one renderer; there is no fallback from one to the other.

---

## 1. WebGL Fragment Shader: Implicit Curves

Implicit equations $F(x, y) = 0$ are transpiled from their `ExprNode` residual into GLSL (`compileToGLSL` in `src/apps/croissant/engine/glsl-compiler.ts`), so panning and zooming only update uniforms. Explicit curves ($y = f(x)$, $x = g(y)$) are **not** compiled to GLSL; they are drawn on the Canvas 2D overlay (Section 2).

Implicit curves are drawn **only** by this shader. If WebGL is unavailable, or the driver rejects a curve's shader, that curve is not drawn and its row shows a "Cannot draw" error (`glslErrors` from `buildGraphScene` plus driver failures found in `WebGLGraphCanvas.tsx`). A CPU path for implicit curves is planned, not built; see [roadmap.md](./roadmap.md).

### Shader Architecture
`buildGraphScene` (`src/apps/croissant/engine/graphScene.ts`) compiles each implicit cell's residual, and `generateFragmentShader` builds one fragment shader that evaluates all of them per pixel. Each residual becomes its own function so it can be sampled at neighbouring pixels:

```glsl
precision highp float;

uniform vec2 u_resolution;
uniform vec2 u_viewMin;
uniform vec2 u_viewMax;
uniform float u_gridStep;
uniform float u_dpr;
// ... plus background, grid and axis colour uniforms

float F0(vec2 p) { return ((pow(abs(p.x), 2.0) + pow(abs(p.y), 2.0)) - 25.0); }

void main() {
  vec2 mathCoord = u_viewMin + (gl_FragCoord.xy / u_resolution) * (u_viewMax - u_viewMin);
  vec2 mathPerPixel = (u_viewMax - u_viewMin) / u_resolution;
  // 1. major / minor grid lines, 2. axes, 3. one block per implicit curve
  gl_FragColor = finalColor;
}
```

The shader is regenerated only when the list of compiled implicit curves changes (it is memoised on `glslCompiled`), not on pan or zoom.

### Key Transpilation Mechanisms

1. **Implicit Equations ($F(x, y) = 0$)**:
   An equation `left = right` becomes the residual $F = \text{left} - \text{right}$ (`transformEquation`, after cancelling strictly positive factors). The shader draws the curve from the distance to the zero set, $d = |F| / |\nabla F|$, in device pixels, with the gradient estimated by central differences one pixel apart:
   ```glsl
   grad = vec2(fxp - fxm, fyp - fym) * 0.5;
   curv = max(abs(fxp + fxm - 2.0 * f0), abs(fyp + fym - 2.0 * f0));
   if (gradLen > 0.0 && curv < gradLen) {
     d = abs(f0) / gradLen;
     // smoothstep anti-aliasing around curveHalfWidth (1.25 CSS px)
   }
   ```
   This gives every implicit curve the same visible width as the Canvas 2D explicit curves. A second difference much larger than the gradient means the pixel is next to a pole (e.g. $1/x$), not a root, and it is skipped.

2. **Powers of Negative Bases**:
   GLSL's `pow(x, y)` is undefined for $x < 0$. The compiler classifies constant exponents (`exponentParity`) and emits:
   ```glsl
   // even integer, or p/q with p even and q odd: x^2
   pow(abs(p.x), 2.0)
   // odd integer, or p/q with p and q odd: x^3
   (sign(p.x) * pow(abs(p.x), 3.0))
   // anything else: real only for x >= 0
   mpow(p.x, 0.5)
   ```
   `mpow` and functions GLSL ES 1.0 lacks (reciprocal trig, hyperbolic and inverse hyperbolic, as `m_<name>` helpers) are defined in the shader preamble. Where a value is undefined they return the sentinel `GLSL_UNDEFINED` (`1e30`), which is constant over the region so nothing is drawn there.

3. **Logarithmic Base Change**:
   GLSL only provides natural logarithm `log(x)`. Custom bases are automatically transformed into natural log ratios:
   $$\log_b(x) \implies \frac{\ln(x)}{\ln(b)}$$

4. **Unknown Symbols**:
   Only `x`, `y`, `pi`, `e` and `tau` compile. Any other symbol throws `GLSLCompileError` ("Unrecognized symbol"), so the curve is reported on its row rather than drawn everywhere. In practice a cell with another name never gets here: `parseExpression` (`engine/evaluator.ts`) reports "Unknown constant a" first, from the same list (`KNOWN_SYMBOLS`); keep the two in step.

---

## 2. Canvas 2D Overlay: Explicit Curves, Vectors & Matrices

Explicit curves, vector fields, constant vectors and 2x2 matrix grids are evaluated on the CPU with compiled mathjs functions and drawn on a Canvas 2D overlay stacked above the WebGL canvas (`src/apps/croissant/engine/plotters.ts`, and the vector code in `WebGLGraphCanvas.tsx`). The overlay is redrawn on every pan and zoom, and still draws (with its own background and axes) when WebGL is unavailable.

### 1. Adaptive Recursive Subdivision for Explicit Curves
On top of a coarse fixed-step pass, explicit function curves ($y = f(x)$ or $x = g(y)$) use an adaptive subdivision algorithm to maintain smoothness across varying curvature.

```
       P0 (x0, y0)
        \
         \    P_mid (sampled)
          \   * <--- Check distance 'd' to line P0-P1
           \ /       If d > pixelTolerance (0.5px), subdivide recursively!
            \
             P1 (x1, y1)
```

- **Algorithm**:
  1. Sample a coarse grid of $\max(10, \lfloor W / 5 \rfloor)$ intervals across the viewport (`plotExplicitY`; `plotExplicitX` does the same along $y$).
  2. For each interval with endpoints $(x_0, y_0)$ and $(x_1, y_1)$, sample the midpoint $x_{\text{mid}} = (x_0 + x_1) / 2$.
  3. Compute perpendicular distance $d$ from $(x_{\text{mid}}, f(x_{\text{mid}}))$ to the line segment $\overline{P_0 P_1}$.
  4. If $d > \text{pixelTolerance}$ ($0.5\text{px}$) and subdivision depth $< \text{maxDepth}$ ($6$), recursively subdivide left and right halves. Intervals with an undefined endpoint are always subdivided, so the curve ends close to where it becomes undefined.
- **Domain Holes**: For `y = f(x)`, a value forbidden by a division-by-zero domain constraint (`forbiddenValue`, see Section 3 of [architecture.md](./architecture.md)) is skipped, and an open circle filled with the canvas background colour is drawn at the limit point.
- **Benefit**: Samples high-frequency curves densely while spending minimal CPU cycles on straight segments.

### 2. Vector Fields & Constant Vectors
- **Constant Vectors**: Constant 2D vectors $[v_x, v_y]$ are detected during AST evaluation and rendered as singular position vectors originating at $(0,0) \to (v_x, v_y)$ at true 1:1 scale with bracket tip labels `[v_x, v_y]` and origin anchor dots.
- **Variable Vector Fields**: Evaluated on a dynamic grid with **100% Linear Viewport-Adaptive Field Scaling** ($S_{\text{viewport}} = \frac{1.0 \cdot vStep \cdot (\text{lenScale} / 0.2)}{\bar{M}}$). The average rendered vector arrow length across visible screen grid points is guaranteed to equal **1.0 grid step** ($1.0 \cdot vStep$). Undefined or infinite evaluation points at asymptote boundaries (e.g., $x = 0$ in $[1, 1 - y/x]$) are strictly filtered via `Number.isFinite` during magnitude sampling and rendering, preventing scale factor corruption.
- **Per-Cell Customization**: Supports per-cell overrides for Single vs Field display, Arrow Length Scale, Per-Cell Normalization (vector field mode), and Per-Cell Color Scheme (Monochrome vs Magnitude Heat).
- *See [linear-algebra-and-vector-fields.md](./linear-algebra-and-vector-fields.md) for complete technical architecture.*

### 3. 2x2 Matrix Grid Transformations
For 2x2 matrices $\begin{pmatrix} a & b \\ c & d \end{pmatrix}$:
- The engine applies the linear transformation $\vec{x}' = \mathbf{A} \vec{x}$ to Cartesian coordinate grid lines.
- Illustrates linear algebra concepts like shearing, rotation, scaling, and determinant spatial area changes in real time with animated matrix interpolation.
- *See [linear-algebra-and-vector-fields.md](./linear-algebra-and-vector-fields.md) for full matrix transformation details.*

---

## 3. Discontinuity & Asymptote Handling

Functions like $y = \tan(x)$ or $y = \frac{1}{x}$ contain vertical asymptotes where the function jumps across $\pm \infty$. Naive plotting engines draw spurious vertical lines connecting these points.

### Heuristic Discontinuity Detector
During path generation, the plotter compares each point with the previous one. For $y = f(x)$ (`plotExplicitY`) it breaks the line with `ctx.moveTo()` when both

$$y_i \cdot y_{i-1} < 0 \quad\text{and}\quad |y_{\text{px}, i} - y_{\text{px}, i-1}| > 0.4 \cdot \text{canvasHeight}$$

that is, when the function changes sign across a jump of more than 40% of the canvas height. `plotExplicitX` applies the same test to $x$ and the canvas width. Points that are undefined or non-finite (`NaN`, $\pm\infty$) also start a new segment.

---

## 4. Performance & Future Optimization Roadmap

- [ ] **CPU Path for Implicit Curves**: Draw implicit curves without WebGL (not built; see [roadmap.md](./roadmap.md)).
- [ ] **GLSL Matrix Transpilation**: Extend `glsl-compiler.ts` to support matrix linear transformations natively on GPU fragment shaders.
- [ ] **Adaptive Sampling for Implicit Shaders**: Implement adaptive Ray Marching / Quadtree bounding boxes in WebGL for high-degree implicit polynomials.
- [ ] **Complex Domain Boundaries**: Native visual indicator for complex/imaginary regions (e.g., $y = \sqrt{x}$ when $x < 0$).

---

## 5. Related Documentation

- **[architecture.md](./architecture.md)**: System design and state management overview.
- **[parser.md](./parser.md)**: AST parsing and translation pipeline.
- **[mathlive-latex.md](./mathlive-latex.md)**: LaTeX editor integration and event handling.
