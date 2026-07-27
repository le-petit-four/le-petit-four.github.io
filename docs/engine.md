# Manifold Graphing Engine Implementation & Logic

The Manifold mathematical engine powers high-performance 2D math plotting. It uses a **Dual Rendering Pipeline** that combines WebGL fragment shader execution with HTML5 Canvas 2D CPU fallback plotters.

---

## 1. Primary Pipeline: WebGL-First GPU Shader Compilation

To achieve smooth 60 FPS viewport manipulation (panning, zooming) without CPU-bound bottlenecks, the engine transpiles mathematical Abstract Syntax Trees (`ManifoldNode`) into native GLSL fragment shaders (`src/engine/glsl-compiler.ts`).

### Shader Architecture
When rendering, `WebGLGraphCanvas.tsx` dynamically constructs a fragment shader that evaluates all visible mathematical expressions per pixel simultaneously.

```glsl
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

  vec4 finalColor = vec4(1.0, 1.0, 1.0, 1.0); // Background canvas color
  float d;
  float alpha;

  // Render expression distance fields...
  gl_FragColor = finalColor;
}
```

### Key Transpilation Mechanisms

1. **Explicit Functions ($y = f(x)$)**:
   Transpiled to $d = |y - f(x)|$. The shader colors the pixel using smooth anti-aliased alpha blending:
   ```glsl
   d = abs(mathCoord.y - (sin(mathCoord.x)));
   if (d < thickness) {
     alpha = smoothstep(thickness, thickness * 0.5, d);
     finalColor = mix(finalColor, exprColor, alpha);
   }
   ```

2. **Implicit Equations ($f(x, y) = 0$)**:
   Equations like $x^2 + y^2 = 25$ are transpiled to $d = |(x^2 + y^2) - 25|$.

3. **Odd Exponents & Negative Bases**:
   GLSL's native `pow(x, y)` returns `NaN` if $x < 0$, even for odd integer powers (e.g., $x^3$). The compiler intercepts odd integer exponentiation and emits sign-preserving GLSL:
   ```glsl
   // Transpiled for x^3
   (sign(mathCoord.x) * pow(abs(mathCoord.x), 3.0))
   ```

4. **Logarithmic Base Change**:
   GLSL only provides natural logarithm `log(x)`. Custom bases are automatically transformed into natural log ratios:
   $$\log_b(x) \implies \frac{\ln(x)}{\ln(b)}$$

---

## 2. Fallback Pipeline: Canvas 2D CPU Engine

When expressions contain operations not yet compiled to GLSL (e.g., matrix transformations, vector fields, or dynamic variable arrays), the system uses CPU-bound Canvas 2D algorithms (`src/engine/plotters.ts`).

### 1. Adaptive Recursive Subdivision for Explicit Curves
Instead of fixed horizontal step sampling, explicit function curves ($y = f(x)$ or $x = g(y)$) use an adaptive subdivision algorithm to maintain smoothness across varying curvature.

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
  1. Given endpoints $(x_0, y_0)$ and $(x_1, y_1)$, sample the midpoint $x_{\text{mid}} = (x_0 + x_1) / 2$.
  2. Compute perpendicular distance $d$ from $(x_{\text{mid}}, f(x_{\text{mid}}))$ to the line segment $\overline{P_0 P_1}$.
  3. If $d > \text{pixelTolerance}$ ($0.5\text{px}$) and subdivision depth $< \text{maxDepth}$ ($6$), recursively subdivide left and right halves.
- **Benefit**: Samples high-frequency curves densely while spending minimal CPU cycles on straight segments.

### 2. Marching Squares for Implicit Plotting
For implicit equations ($f(x,y) = 0$), CPU rendering divides the viewport into a grid of cells (e.g., 4px resolution):

- Vertices are evaluated to check the sign of $f(x,y)$.
- Look up cell topology from a 16-case Marching Squares lookup table.
- Perform linear interpolation along cell edges to pinpoint exact zero-crossing points, rendering smooth contour segments.

### 3. Vector Fields & Constant Vectors
- **Constant Vectors**: Constant 2D vectors $[v_x, v_y]$ are detected during AST evaluation and rendered as singular position vectors originating at $(0,0) \to (v_x, v_y)$ at true 1:1 scale with bracket tip labels `[v_x, v_y]` and origin anchor dots.
- **Variable Vector Fields**: Evaluated on a dynamic grid with **100% Linear Viewport-Adaptive Field Scaling** ($S_{\text{viewport}} = \frac{1.0 \cdot vStep \cdot (\text{lenScale} / 0.2)}{\bar{M}}$). The average rendered vector arrow length across visible screen grid points is guaranteed to equal **1.0 grid step** ($1.0 \cdot vStep$). Undefined or infinite evaluation points at asymptote boundaries (e.g., $x = 0$ in $[1, 1 - y/x]$) are strictly filtered via `Number.isFinite` during magnitude sampling and rendering, preventing scale factor corruption.
- **Per-Cell Customization**: Supports per-cell overrides for Single vs Field display, Arrow Length Scale, Per-Cell Normalization (vector field mode), and Per-Cell Color Mapping (Expression Color vs Heatmap).
- *See [linear-algebra-and-vector-fields.md](./linear-algebra-and-vector-fields.md) for complete technical architecture.*

### 4. 2x2 Matrix Grid Transformations
For 2x2 matrices $\begin{pmatrix} a & b \\ c & d \end{pmatrix}$:
- The engine applies the linear transformation $\vec{x}' = \mathbf{A} \vec{x}$ to Cartesian coordinate grid lines.
- Illustrates linear algebra concepts like shearing, rotation, scaling, and determinant spatial area changes in real time with animated matrix interpolation.
- *See [linear-algebra-and-vector-fields.md](./linear-algebra-and-vector-fields.md) for full matrix transformation details.*

---

## 3. Discontinuity & Asymptote Handling

Functions like $y = \tan(x)$ or $y = \frac{1}{x}$ contain vertical asymptotes where the function jumps across $\pm \infty$. Naive plotting engines draw spurious vertical lines connecting these points.

### Heuristic Discontinuity Detector
During continuous path generation, the plotter calculates the vertical pixel jump between adjacent points:

$$\Delta y_{\text{px}} = |y_{\text{px}, i} - y_{\text{px}, i-1}|$$

If $\Delta y_{\text{px}} > \frac{\text{canvasHeight}}{2}$ and the direction of slopes around the step flips sign, the engine flags a discontinuity and executes a `ctx.moveTo()` break, preventing unnatural vertical connecting lines across asymptotes.

---

## 4. Performance & Future Optimization Roadmap

- [ ] **GLSL Matrix Transpilation**: Extend `glsl-compiler.ts` to support matrix linear transformations natively on GPU fragment shaders.
- [ ] **Adaptive Sampling for Implicit Shaders**: Implement adaptive Ray Marching / Quadtree bounding boxes in WebGL for high-degree implicit polynomials.
- [ ] **Complex Domain Boundaries**: Native visual indicator for complex/imaginary regions (e.g., $y = \sqrt{x}$ when $x < 0$).

---

## 5. Related Documentation

- **[architecture.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/architecture.md)**: System design and state management overview.
- **[parser.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/parser.md)**: AST parsing and translation pipeline.
- **[mathlive-latex.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/mathlive-latex.md)**: LaTeX editor integration and event handling.
