# Linear Algebra & Vector Fields in Croissant

This document provides a comprehensive technical overview of **Linear Algebra, 2x2 Matrix Transformations, Constant Position Vectors, and Vector Field Scaling Algorithms** in Croissant.

---

## 1. Vector Representations

Croissant supports two primary vector visual representations: **Singular Origin Position Vectors** and **Grid-Sampled Vector Fields**.

### Constant Vectors & Singular Origin Visualization
When a 2D vector expression (such as $\begin{bmatrix} 3 \\ 4 \end{bmatrix}$ or $[1, 2]$) does not contain free variables $x$ or $y$:
1. **Automatic Detection**: Evaluated during parsing (`parseExpression`) by checking invariance across sample points. `isConstantVector` is flagged `true` and constant values $[v_x, v_y]$ are extracted.
2. **Singular Origin Rendering**: Rendered as a single position vector originating at $(0, 0)$ and terminating at $(v_x, v_y)$ at **true 1:1 coordinate scale**.
3. **Tip Coordinate Labels**: Rendered in bracket notation `[v_x, v_y]` (15px bold font) anchored near the vector arrowhead.
4. **Anchor Marker**: An origin anchor dot ($r = 3.5\text{px}$) is drawn at $(0,0)$.

```
   y ^
     |           [v_x, v_y]
     |              /|
     |             /
     |            /  Singular Vector (1:1 Scale)
     |           /
     +----------•-------------> x
              (0,0) Anchor
```

### Variable Vector Fields
When a 2D vector expression contains $x$ or $y$ (such as $\begin{bmatrix} -y \\ -x \end{bmatrix}$ or $[x, y]$):
- Evaluated over a 2D sampling grid at steps $vStep$ spanning the visible viewport $[x_{\text{min}}, x_{\text{max}}] \times [y_{\text{min}}, y_{\text{max}}]$.

---

## 2. 2x2 Matrix Transformations

Croissant visualizes 2x2 linear matrix transformations $\mathbf{A} = \begin{bmatrix} a & b \\ c & d \end{bmatrix}$ applied to 2D space:

- **Grid Deformations**: `drawTransformedGrid` (`src/apps/croissant/engine/plotters.ts`) transforms grid lines under linear mapping $\vec{v} \mapsto \mathbf{A}\vec{v}$ on the Canvas 2D overlay, with the transformed axes highlighted, to visually illustrate shearing, rotation, scaling, and determinant orientation flipping.
- **Basis Vectors** (optional, off by default; `matrixShowBasisVectors` in Visual Settings): Draws the transformed basis vectors $\mathbf{A}\hat{i}$ (Pistache green, labelled `î`) and $\mathbf{A}\hat{j}$ (Lavande purple, labelled `ĵ`).
- **Animated Matrix Interpolation**: A matrix row's play button interpolates the grid from the identity to $\mathbf{A}$ over a configurable duration (default $1500\text{ms}$) with configurable easing functions (`cubic`, `smoothstep`, `linear`).

---

## 3. Vector Field Scaling Algorithms

Croissant provides three distinct vector scaling algorithms in `WebGLGraphCanvas.tsx`:

### A. Grid Adaptive Mode (100% Linear Magnitude Scaling) — Default
Preserves **100% mathematical magnitude linearity** ($\|\vec{V}_A\| = 2 \|\vec{V}_B\| \implies \text{Length}_A = 2 \text{Length}_B$).

1. **Mean Magnitude Benchmark**: Scans visible sample points and computes the average magnitude $\bar{M} = \frac{1}{N} \sum_{i=1}^N \|\vec{V}(x_i, y_i)\|$. Non-finite points (e.g. $x = 0$ in $[1, 1 - y/x]$ where division by zero returns `Infinity` or `NaN`) are strictly filtered via `Number.isFinite` so that singular points do not corrupt $\bar{M}$ or collapse the viewport scale factor to zero.
2. **Linear Viewport Scale Factor**:
   $$S_{\text{viewport}} = \frac{1.0 \cdot vStep \cdot (\text{effectiveLenScale} / 0.2)}{\max(1e-6, \bar{M})}$$
3. **Rendered Displacement**:
   $$\vec{V}_{\text{rendered}}(x, y) = \vec{V}(x, y) \cdot S_{\text{viewport}}$$
   - **Result**: Average rendered vector length across the visible screen is **exactly 1.0 grid step** ($1.0 \cdot vStep$).
   - Central vectors in fields like $[-y, -x]$ scale to clear, readable lengths without non-linear curve distortion.
   - Extreme corner outliers beyond $1.2 \cdot vStep$ are softly capped at $1.2 \cdot vStep$ to prevent canvas clutter.

### B. Math Absolute Mode
Renders exact 1:1 math coordinate displacements:
$$\vec{V}_{\text{rendered}}(x, y) = \vec{V}(x, y) \cdot (\text{effectiveLenScale})$$

### C. Unit Length Normalization (Vector Field Mode)
Scales every vector to equal unit length ($1.0 \cdot vStep$):
$$\vec{V}_{\text{rendered}}(x, y) = \frac{\vec{V}(x, y)}{\|\vec{V}(x, y)\|} \cdot 1.0 \cdot vStep \cdot \left(\frac{\text{effectiveLenScale}}{0.2}\right)$$
- Ideal for direction field and slope trajectory analysis without magnitude clutter.

---

## 4. Per-Cell Vector Controls

Each vector expression row features dedicated per-cell controls in its options popover (`ExpressionRow.tsx`):

| Control | Description | Options |
| :--- | :--- | :--- |
| **Single vs Field** | Render constant vectors as single origin vector or grid field | `Single` (constant only) \| `Field` |
| **Length Scale** | Multiplier slider for arrow displacement | `0.05x` to `1.00x` (step 0.05) |
| **Normalize Arrow Lengths** | Scale all arrows to equal unit length (vector field mode) | `ON` \| `OFF` |
| **Color Scheme** | Palette coloring strategy | `Monochrome` (expression color) \| `Magnitude Heat` |
| **Scaling Context** | Choose magnitude scaling behavior | `Grid Relative` (Grid Adaptive, A) \| `Absolute Units` (Math Absolute, B) |

Each control falls back to the global value in Visual Settings → Vectors when the cell has no override.

---

## 5. Dynamic Contrast & Theme Resolution

To guarantee high visibility across light, dark, and OLED themes:
- `resolveVisibleColor(color, theme)` swaps each macaron filling for its brighter night tone, and black (`#000000`, `black`, `rgb(0,0,0)`) for white, when the Night bakery or Midnight theme is active.
- Applied uniformly across canvas curves, singular vectors, origin anchor dots, tip labels, expression row indicators, and color picker swatch options.
