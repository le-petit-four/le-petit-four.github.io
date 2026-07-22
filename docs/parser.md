# Math Parsing & Evaluation Logic

Manifold relies on a multi-stage parsing pipeline that translates raw LaTeX input into semantic mathematical Abstract Syntax Trees (ASTs), preparing them for symbolic evaluation or GLSL shader transpilation.

---

## 1. Multi-Stage Pipeline Workflow

```
   Raw LaTeX String (e.g., "\sin(x) + \log_2(x)")
                          │
                          ▼
            [MathLive Web Component]
                          │
                          ▼
         [@cortex-js/compute-engine Parser]
                          │
                          ▼
               MathJSON AST Representation
   ["Add", ["Sin", "x"], ["Log", "x", 2]]
                          │
                          ▼
             [mathjsonToMathJS Conversion]
                          │
                          ▼
              MathJS Parsable String
                 "sin(x) + log(x, 2)"
                          │
             ┌────────────┴────────────┐
             ▼                         ▼
   [mathjs AST Parsing]      [GLSL Compiler Transpile]
             │                         │
             ▼                         ▼
    `ManifoldNode` AST        Native GLSL String
(Evaluated on CPU Canvas)   (Evaluated on WebGL GPU)
```

---

## 2. AST Data Structures (`src/engine/ast.ts`)

The central internal tree representation is defined by `ManifoldNode`:

```typescript
export type ManifoldNode =
  | ConstantNode
  | SymbolNode
  | OperatorNode
  | FunctionNode
  | AssignmentNode
  | EquationNode
  | MatrixNode;

export interface ConstantNode   { type: 'Constant'; value: number; }
export interface SymbolNode     { type: 'Symbol'; name: string; }
export interface OperatorNode   { type: 'Operator'; operator: string; args: ManifoldNode[]; }
export interface FunctionNode   { type: 'Function'; fn: string; args: ManifoldNode[]; }
export interface AssignmentNode { type: 'Assignment'; name: string; value: ManifoldNode; }
export interface EquationNode   { type: 'Equation'; left: ManifoldNode; right: ManifoldNode; }
export interface MatrixNode     { type: 'Matrix'; elements: ManifoldNode[][]; }
```

---

## 3. MathJSON Translation & Custom Operator Interception

MathJSON represents expressions as structured JSON arrays, avoiding fragile regex parsing. However, CortexJS parses certain customized LaTeX strings (like custom subscript logarithms or `\operatorname` tags) in non-standard ways.

### Custom Interceptions (`src/engine/mathjson.ts`)

1. **Logarithms with Custom Bases**:
   - CortexJS may parse `\operatorname{log}_2(x)` as `["Multiply", "log_2", "x"]`.
   - The translation logic intercepts operator strings matching `/^log(_.*)?$/`, extracts the base subscript, and reformats the output into `log(x, base)` compatible with `mathjs`.

2. **Natural Logarithm**:
   - `\ln(x)` or `\operatorname{ln}(x)` is translated to `log(x)` (which represents natural log in `mathjs`).

3. **Unsupported Calculus Operations**:
   - Operations like `Integrate`, `Derivative`, `Sum`, `Product`, and `Limit` are recognized by the parser but throw clear user-facing error messages:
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

- **[architecture.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/architecture.md)**: High-level architectural overview.
- **[engine.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/engine.md)**: Dual rendering engine and shader compilation logic.
- **[mathlive-latex.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/mathlive-latex.md)**: MathLive interactive editor and shadow DOM styling.
