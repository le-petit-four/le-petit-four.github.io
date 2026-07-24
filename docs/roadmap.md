# Manifold Development Roadmap & Future TODO Backlog

This document records the prioritized development roadmap and upcoming feature backlog, organized in a gradual and stable implementation sequence for future iterations.

---

## 1. Deferred Note: Virtual Keyboard Keycap Polish
- **Status**: Deferred / Paused.
- **Context**: Fine-tuning MathLive's shadow-DOM keycap rendering for multi-row matrices remains complex due to MathLive's internal font engine constraints; paused to prioritize core mathematical engine capabilities.

---

## 2. Phase 1: Interactive Curve Point Inspection & Coordinates
- **Description**: Enable users to click, hover, or drag along any plotted function/curve on the canvas to inspect exact $(x, y)$ coordinate values in real time.
- **High-Level Direction**: Introduce a curve-snapping inspection cursor that highlights the active point on the plot and displays a floating coordinate badge containing evaluated numerical values.

---

## 3. Phase 2: Vector Syntax Unification & Notation Standardization
- **Description**: Unify how vector expressions are represented and converted between different input syntaxes:
  - Vertical matrix vectors: $\begin{pmatrix} v_x \\ v_y \end{pmatrix}$
  - Typed square-bracket vectors: `[vx, vy]`
  - Angle-bracket vector notation: $\langle v_x, v_y \rangle$
- **High-Level Direction**: Standardize the internal evaluation AST representation while providing user options to choose their preferred visual vector display format across formula blocks.

---

## 4. Phase 3: Single Vector Rendering & Vector Arithmetic Modes
- **Description**: Support rendering individual geometric vectors (anchored arrow vectors) as an alternative to rendering vector expressions strictly as whole-plane direction fields.
- **High-Level Direction**: Allow single 2D vectors to support vector arithmetic operations (addition, scalar scaling, dot/cross product visualizations) and linear transformation mappings cleanly on the graph canvas.

---

## 5. Phase 4: AST Explorer Interactivity & Layout Modes
- **Description**: Enhance the Visual AST Tree inspector with configurable node interactivity options.
- **High-Level Direction**: Introduce configurable layout modes for AST tree nodes:
  - **Snap-to-Origin Mode**: Dragged nodes snap back to their structured tree positions upon release.
  - **Free-Form Placement**: Nodes remain where dropped for custom visual rearrangement.
  - **Static / Non-Draggable Mode**: Read-only structured tree visualization.
  - **Bounded Range Interaction**: Constrained dragging within sub-tree regions.
