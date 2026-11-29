# Math Parsing & Evaluation Logic

Croissant relies on a multi-stage parsing pipeline that translates raw LaTeX input into semantic mathematical Abstract Syntax Trees (ASTs), preparing them for symbolic evaluation or GLSL shader transpilation.

---

## 1. Multi-Stage Pipeline Workflow

```
   Raw LaTeX String (e.g., "\sin(x) + \log_2(x)")
                          │
                          ▼
     [MathLive <math-field>, MathInput.tsx]
                          │  (debounced 300 ms)
                          ▼
   [Cortex ComputeEngine `ce.parse`, computeEngine.ts]
                          │
                          ▼
               MathJSON AST Representation
   ["Add", ["Sin", "x"], ["Log", "x", 2]]
                          │
                          ▼
         [mathJSONToMathJS, mathjson.ts]
                          │
                          ▼
              MathJS Parsable String
                 "sin(x) + log(x, 2)"
                          │
                          ▼
     [mathjs `parse` + convertMathJsToExpr]
                          │
                          ▼
                 `ExprNode` AST
                          │
                          ▼
     [transformEquation, algebra/simplifier.ts]
      plot type, domain constraints, residual
                          │
             ┌────────────┴────────────┐
             ▼                         ▼
   explicit-y / explicit-x         implicit F = 0
   mathjs `compile(evalString)`    compileToGLSL(residual)
   (Canvas 2D, CPU)                (WebGL fragment shader)
```

All of this runs in `parseExpression` (`src/apps/croissant/engine/evaluator.ts`) except the last step, which `buildGraphScene` (`src/apps/croissant/engine/graphScene.ts`) performs. 2D vectors and 2x2 matrices skip the split: they are evaluated with compiled mathjs functions and drawn on the Canvas 2D overlay.

> **Do not pass mathjs strings back to `ce.parse`.** Cortex parses LaTeX, so a mathjs string such as `x ^ 10` would be read as `x^1 * 0`.

---

## 2. AST Data Structures (`src/apps/croissant/engine/ast.ts`)

The central internal tree representation is defined by `ExprNode`:

```typescript
export type ExprNode =
  | ConstantNode
  | SymbolNode
  | OperatorNode
  | FunctionNode
  | AssignmentNode
  | EquationNode
  | MatrixNode;

export interface ConstantNode   { type: 'Constant'; value: number; }
export interface SymbolNode     { type: 'Symbol'; name: string; }
export interface OperatorNode   { type: 'Operator'; operator: string; args: ExprNode[]; }
export interface FunctionNode   { type: 'Function'; fn: string; args: ExprNode[]; }
export interface AssignmentNode { type: 'Assignment'; name: string; value: ExprNode; }
export interface EquationNode   { type: 'Equation'; left: ExprNode; right: ExprNode; }
export interface MatrixNode     { type: 'Matrix'; elements: ExprNode[][]; }
```

---

## 3. MathJSON Translation & Custom Operator Interception

MathJSON represents expressions as structured JSON arrays, avoiding fragile regex parsing. However, CortexJS parses certain customized LaTeX strings (like custom subscript logarithms or `\operatorname` tags) in non-standard ways.

### Custom Interceptions (`src/apps/croissant/engine/mathjson.ts`)

1. **Logarithms with Custom Bases**:
   - CortexJS may parse `\operatorname{log}_2(x)` as `["Multiply", "log_2", "x"]`.
   - The translation logic intercepts operator strings matching `/^log(_.*)?$/`, extracts the base subscript, and reformats the output into `log(x, base)` compatible with `mathjs`.

2. **Natural Logarithm**:
   - `\ln(x)` or `\operatorname{ln}(x)` is translated to `log(x)` (which represents natural log in `mathjs`).

3. **Display-Only Calculus & Structures**:
   - Before conversion, `parseExpression` searches the MathJSON for `Integrate`, `D`, `Derivative`, `PartialDerivative`, `Limit`, `Sum`, `Product` and `Determinant`. A cell containing one is shown with a "Display only: ... are not evaluated yet" note instead of an error, and is not drawn. Vectors that are not 2D and matrices that are not 2x2 are treated the same way ("... are not drawn").
   - `mathJSONToMathJS` still throws for these operators as a fallback, should one reach it:
     ```typescript
     case 'Integrate':
       throw new Error('Integration not computationally supported yet');
     case 'Limit':
       throw new Error('Limits not computationally supported yet');
     ```

---

## 4. Error Translation & Formatting

CortexJS error nodes return low-level machine codes or raw strings. The parser normalizes these via `formatCortexError`:

```typescript
export function formatCortexError(json: any): string {
  // Extracts raw machine error string...
  const rawMsg = errorMsg.replace(/'/g, '');
  switch (rawMsg) {
    case 'unexpected-delimiter': return 'Unexpected delimiter';
    case 'missing': return 'Missing required argument';
    case 'incompatible-type': return 'Incompatible type or missing structure';
    case 'expected-closing-delimiter': return 'Expected closing delimiter';
    default: return rawMsg;
  }
}
```

This prevents internal engine stack trace dumps and displays clean, intuitive warnings directly on the UI expression row.

---

## 5. Related Documentation

- **[architecture.md](./architecture.md)**: High-level architectural overview.
- **[engine.md](./engine.md)**: Dual rendering engine (WebGL shader for implicit curves, Canvas 2D for the rest) and shader compilation logic.
- **[mathlive-latex.md](./mathlive-latex.md)**: MathLive interactive editor and shadow DOM styling.
