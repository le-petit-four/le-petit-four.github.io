/**
 * Whole-page samples: ready-made cell lists that replace the page, picked
 * from the Samples menu (unlike templates, which add one cell). Each one shows
 * off something Croissant can draw.
 *
 * Plain data: `useExpressions` turns a spec into cells (parsing the LaTeX), so
 * the samples can be unit tested without React.
 */

export type SampleCellSpec =
  | {
      type: 'math';
      latex: string;
      /** Hidden cells are listed but not drawn until toggled on. */
      visible?: boolean;
      /** Index into the macaron colours; defaults to the cell's position. */
      color?: number;
      vectorRenderMode?: 'single' | 'field';
    }
  | { type: 'text'; content: string };

export interface Sample {
  id: string;
  title: string;
  /** One line for the menu. */
  blurb: string;
  cells: SampleCellSpec[];
}

// The croissant is a lune (the app's first logo): inside the circle C1 = 0 and
// outside C2 = 0, with
//   C1 = x^2 + y^2 - 36              (centre (0, 0), radius 6)
//   C2 = (x - 3)^2 + (y - 2)^2 - 25  (centre (3, 2), radius 5).
// The lune is max(C1, -C2) < 0, and max(a, b) = (a + b + |a - b|) / 2, so
// (after halving) its outline is H = 0 with
//   H = 3x + 2y - 12 + |x^2 + y^2 - 3x - 2y - 24|.
// A ridge is a line L = 0 kept only inside the lune: L / sqrt(-H) = 0. Inside
// the lune the square root is real and positive, so the zero set is the line;
// outside it is undefined, so nothing is drawn there. (Forms like
// |L| + H + |H| = 0 have the right zero set but a kink on the line, which the
// shader's pole test rejects, leaving a gap down the middle of each ridge.)
const H_ABS = '\\left|x^2+y^2-3x-2y-24\\right|';
const H = `3x+2y-12+${H_ABS}`;
const ridge = (line: string) => `\\frac{${line}}{\\sqrt{12-3x-2y-${H_ABS}}}=0`;

export const SAMPLES: Sample[] = [
  {
    id: 'croissant',
    title: 'Croissant',
    blurb: 'A croissant lune, drawn from two circles with implicit equations',
    cells: [
      {
        type: 'text',
        content:
          'A **croissant** is a lune: inside the circle $x^2+y^2=36$ and outside $(x-3)^2+(y-2)^2=25$. ' +
          'Using $\\max(a,b)=\\frac{a+b+|a-b|}{2}$, its outline is one equation. ' +
          'Each ridge is a line divided by $\\sqrt{\\cdot}$ of the same expression, so it only exists inside the lune. Show the two hidden circles to see the construction.',
      },
      { type: 'math', latex: `${H}=0`, color: 5 },
      { type: 'math', latex: ridge('x-4y+8'), color: 5 },
      { type: 'math', latex: ridge('x-y'), color: 5 },
      { type: 'math', latex: ridge('4x-y-10'), color: 5 },
      { type: 'math', latex: 'x^2+y^2=36', visible: false, color: 4 },
      { type: 'math', latex: '(x-3)^2+(y-2)^2=25', visible: false, color: 0 },
    ],
  },
  {
    id: 'curves',
    title: 'Curves and asymptotes',
    blurb: 'Explicit graphs with breaks at asymptotes and a removable hole',
    cells: [
      { type: 'math', latex: 'y=\\sin(x)' },
      { type: 'math', latex: 'y=\\frac{x^2}{10}' },
      { type: 'math', latex: 'y=\\tan(x)' },
      { type: 'math', latex: 'y=\\frac{\\sin(x)}{x}' },
      {
        type: 'text',
        content: '$\\tan x$ breaks at its asymptotes instead of joining them, and $\\frac{\\sin x}{x}$ shows an open circle where it is undefined at $x=0$.',
      },
    ],
  },
  {
    id: 'implicit',
    title: 'Implicit curves',
    blurb: 'The folium of Descartes, its asymptote and a heart',
    cells: [
      { type: 'math', latex: 'x^3+y^3=9xy' },
      { type: 'math', latex: 'x+y=-3' },
      // The heart (x^2 + y^2 - 1)^3 = x^2 y^3, scaled by 3 and moved to (-6, -6).
      { type: 'math', latex: '\\left((x+6)^2+(y+6)^2-9\\right)^3=3(x+6)^2(y+6)^3', color: 0 },
      {
        type: 'text',
        content: 'Curves that are not of the form $y=f(x)$ are drawn on the GPU from $F(x,y)=0$. The folium of Descartes $x^3+y^3=3axy$ (here $a=3$) approaches the line $x+y=-a$ in both directions.',
      },
    ],
  },
  {
    id: 'vector-field',
    title: 'Vector field',
    blurb: 'A rotation field and a saddle, drawn as arrows',
    cells: [
      { type: 'math', latex: '\\begin{bmatrix}-y\\\\x\\end{bmatrix}', vectorRenderMode: 'field' },
      { type: 'math', latex: '\\begin{bmatrix}-y\\\\-x\\end{bmatrix}', vectorRenderMode: 'field', visible: false },
      {
        type: 'text',
        content: 'A vector in $x$ and $y$ is drawn as a field of arrows. Hide the rotation and show the saddle to compare; the cell settings change arrow length and colouring.',
      },
    ],
  },
  {
    id: 'matrix',
    title: 'Matrix transform',
    blurb: 'A 2×2 matrix bending the grid, with a play button',
    cells: [
      { type: 'math', latex: '\\begin{bmatrix}1&1\\\\0&1\\end{bmatrix}' },
      { type: 'math', latex: '\\begin{bmatrix}2\\\\1\\end{bmatrix}', color: 2 },
      {
        type: 'text',
        content: 'A $2\\times2$ matrix transforms the grid; press play on the matrix cell to animate it from the identity. A constant vector is drawn as a single arrow from the origin.',
      },
    ],
  },
];
