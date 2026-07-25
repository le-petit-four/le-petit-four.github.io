# Manifold Development Roadmap & Future TODO Backlog

This document records the development roadmap and abstract feature backlog for future Manifold iterations.

---

## 1. Recently Completed Milestone Accomplishments

- [x] **Constant 2D Vector & Singular Origin Display**: Automatic detection of constant 2D vectors $[v_x, v_y]$, 1:1 scale singular origin vectors, origin anchor dots, and tip coordinate labels.
- [x] **Per-Cell Vector Controls**: Individual cell popovers for Single vs Field, Arrow Length Scale slider, Normalize switch (vector field mode), and Color Mapping mode (Expression Color vs Heatmap).
- [x] **100% Linear Average-Anchored Vector Scaling**: Exact 1:1 magnitude linearity preservation anchored to viewport average magnitude $\bar{M} \implies 1.0 \cdot vStep$.
- [x] **Dynamic Contrast Color Resolution**: Theme-aware `resolveVisibleColor` mapping dark/black colors (`#000000`) to white (`#ffffff`) on dark and OLED themes.
- [x] **WebGL 2x HiDPI Engine Default**: Hardware-accelerated 2x HiDPI rendering default for razor-sharp curves and text.

---

## 2. Abstract Future Feature Goals

### A. Rich Content & Notebook Elements
- **Text & Markdown Cells**: Support rich text annotations, formatted notes, and Markdown documentation blocks alongside formula rows.

### B. Computational & Symbolic Expansion
- **Linear Algebra & Variable Assignments**: Advanced matrix arithmetic, vector operations (addition, dot/cross products, linear combinations), and matrix/vector variable scope bindings.
- **Enhanced Implicit Graphing Solver**: Improved numerical stability and contour resolution for transcendental implicit equations (e.g. $e^{x \cdot y} = e \cdot x$).
- **Inequalities & Region Shading**: Shaded area graphing for 2D region inequalities ($y \le f(x)$, $f(x,y) > 0$).
- **Angle Unit System (Degrees vs Radians)**: Global and per-cell angle unit toggles with automatic trigonometric conversions.

### C. Canvas Interactivity & Interactive Objects
- **Interactive Curve Point Inspection**: Hover and drag along plotted curves to inspect exact $(x, y)$ coordinates in real time.
- **Interactive Objects & Handles**: Draggable geometric handles, dynamic control points, and physically interactive canvas elements.
- **Data Tables & Regression Fitting**: Input data tables with multi-optimization best-fit curve fitting (linear, polynomial, exponential).
- **Physically Interactive AST Rendering**: Interactive, draggable AST tree node layouts with physics-based node arrangements.

### D. Advanced Mathematical Domains
- **Complex Plane Visualization**: Complex number graphing ($z = x + i y$), domain coloring, and conformal mappings.
- **3D Surface & Spatial Rendering**: 3D surface plotting $z = f(x, y)$, 3D vector fields, and 3D camera navigation.
- **Geometry & Set Theory Tools**: Interactive Euclidean geometric constructions (points, lines, circles) and set theory operations.

### E. Persistence & Cloud Capabilities
- **Workspace Persistence & Cloud Sharing**: Save and load cell collections locally (JSON), browser session storage, or shareable online links.
