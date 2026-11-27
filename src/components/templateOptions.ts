/** Templates offered by the new-cell popover. */
export interface TemplateOption {
  id: string;
  title: string;
  latex?: string;
  content?: string;
  type: 'math' | 'text' | 'plain';
  /** Shown in the cell but not evaluated or drawn yet. */
  displayOnly?: boolean;
  category: 'text' | 'matrix' | 'calculus' | 'algebra' | 'geometry';
}

export const TEMPLATE_OPTIONS: TemplateOption[] = [
  // Text & Markdown
  { id: 'txt-header', title: 'Section Header', content: '# Section Header\nDescriptive explanation of the mathematical model...', type: 'text', category: 'text' },
  { id: 'txt-proof', title: 'Proof Step', content: '### Proof Step\nGiven $y = \\sin(x)$, we take the derivative:\n$$\\frac{dy}{dx} = \\cos(x)$$', type: 'text', category: 'text' },
  { id: 'txt-callout', title: 'Info Callout Box', content: '> [!NOTE]\n> Parameter $a$ controls horizontal wave compression.', type: 'text', category: 'text' },
  { id: 'txt-bullets', title: 'Bullet List Note', content: '- Primary frequency: $f_0 = 10\\text{ Hz}$\n- Damping factor: $\\gamma = 0.05$', type: 'text', category: 'text' },
  { id: 'txt-plain', title: 'Plain Text Note', content: 'Simple unformatted note or description...', type: 'plain', category: 'text' },

  // Matrices & Linear Algebra
  { id: 'mat-2x2', title: '2×2 Matrix', latex: '\\begin{bmatrix} 0 & -1 \\\\ 1 & 0 \\end{bmatrix}', type: 'math', category: 'matrix' },
  { id: 'vec-2d', title: '2D Vector Field', latex: '\\begin{bmatrix} -y \\\\ x \\end{bmatrix}', type: 'math', category: 'matrix' },
  { id: 'vec-3d', title: '3D Vector', latex: '\\begin{bmatrix} x \\\\ y \\\\ z \\end{bmatrix}', type: 'math', displayOnly: true, category: 'matrix' },
  { id: 'mat-3x3', title: '3×3 Matrix', latex: '\\begin{bmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{bmatrix}', type: 'math', displayOnly: true, category: 'matrix' },
  { id: 'det', title: 'Determinant', latex: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}', type: 'math', displayOnly: true, category: 'matrix' },

  // Calculus & Analysis
  { id: 'def-int', title: 'Definite Integral', latex: '\\int_{0}^{1} x^2 \\, dx', type: 'math', displayOnly: true, category: 'calculus' },
  { id: 'indef-int', title: 'Indefinite Integral', latex: '\\int \\sin(x) \\, dx', type: 'math', displayOnly: true, category: 'calculus' },
  { id: 'deriv', title: 'Derivative', latex: '\\frac{d}{dx}\\left(x^3\\right)', type: 'math', displayOnly: true, category: 'calculus' },
  { id: 'part-deriv', title: 'Partial Derivative', latex: '\\frac{\\partial}{\\partial x}\\left(x^2 + y^2\\right)', type: 'math', displayOnly: true, category: 'calculus' },
  { id: 'lim', title: 'Limit', latex: '\\lim_{x \\to 0}\\left(\\frac{\\sin(x)}{x}\\right)', type: 'math', displayOnly: true, category: 'calculus' },
  { id: 'sum', title: 'Summation Series', latex: '\\sum_{n=1}^{10} n^2', type: 'math', displayOnly: true, category: 'calculus' },

  // Algebra & Functions
  { id: 'quad', title: 'Quadratic Polynomial', latex: 'y = x^2 - 4x + 3', type: 'math', category: 'algebra' },
  { id: 'rat', title: 'Rational Function', latex: 'y = \\frac{x^2 - 1}{x + 2}', type: 'math', category: 'algebra' },
  { id: 'log', title: 'Logarithm', latex: 'y = \\log_2(x)', type: 'math', category: 'algebra' },
  { id: 'exp', title: 'Exponential Bell Curve', latex: 'y = e^{-x^2}', type: 'math', category: 'algebra' },

  // Geometry & Implicit
  { id: 'vec-flow', title: 'Saddle Vector Flow', latex: '\\begin{bmatrix} \\sin(y) \\\\ \\cos(x) \\end{bmatrix}', type: 'math', category: 'geometry' },
  { id: 'circle', title: 'Implicit Circle', latex: 'x^2 + y^2 = 9', type: 'math', category: 'geometry' },
  { id: 'ellipse', title: 'Implicit Ellipse', latex: '\\frac{x^2}{4} + \\frac{y^2}{9} = 1', type: 'math', category: 'geometry' }
];
