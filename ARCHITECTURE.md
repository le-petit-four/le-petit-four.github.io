# Manifold Architecture

## Graphing Engine

The graphing engine (in `src/engine/grapher.ts`) is designed to evaluate pure mathematics directly via the `@cortex-js/compute-engine` MathJSON AST and `mathjs`.

### Current Plotting Strategies
Equations are automatically classified into three plotting strategies to optimize performance:
1. **Explicit Y-Sweep**: For equations like `y = f(x)` or just `f(x)`. Sweeps across the X-axis mapping `x -> y`.
2. **Explicit X-Sweep**: For equations like `x = f(y)`. Sweeps down the Y-axis mapping `y -> x`.
3. **Implicit Marching Squares**: For implicit equations like `x^2 + y^2 = 25`. It sets up a high-density grid (e.g., 4x4 pixels), evaluates F(x, y) at the corners of every square, and uses a standard 16-state Marching Squares algorithm with linear interpolation to construct the contour.

---

## Future Optimizations (To Be Implemented)

### Offscreen Canvas Render Caching
Currently, the math evaluation (including the heavy Marching Squares algorithm) runs on every `requestAnimationFrame` while animating or changing parameters. When interactive viewport panning (dragging the graph) is implemented, we **must** implement a render cache so we don't fry the CPU while the user is simply moving a static graph around.

**Planned Architecture:**
1. **The 3x3 Buffer**: Create an `OffscreenCanvas` in memory that is exactly 3 times the width and 3 times the height of the current viewport.
2. **Evaluation Phase**: When an equation changes, or the scale (zoom level) changes, evaluate the math across this massive 3x3 viewport and draw the lines to the `OffscreenCanvas`.
3. **Panning Phase (Cache Hit)**: While the user clicks and drags to pan the viewport, **skip all mathematical calculations**. Instead, use `ctx.drawImage()` to instantly blast the correct 1x1 center offset of the `OffscreenCanvas` buffer onto the visible `<canvas>`.
4. **Buffer Invalidation**: If the user pans so far that the visible screen begins to cross the edge of the 3x3 buffer, invalidate the cache, shift the viewport, and re-render a new 3x3 buffer centered on their new location.

*Note: This trades memory/initial-render-latency for extremely smooth 60 FPS panning interactions.*
