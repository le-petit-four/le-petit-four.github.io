/**
 * Utility functions for parsing, cleaning, and transforming LaTeX expressions.
 */

const MATCHING_CLOSE: Record<string, string> = {
  '(': ')', '[': ']', '\\{': '\\}', '\\lbrace': '\\rbrace', '\\lbrack': '\\rbrack',
  '\\langle': '\\rangle', '|': '|', '\\|': '\\|', '\\vert': '\\vert', '\\Vert': '\\Vert',
  '\\lvert': '\\rvert', '\\lVert': '\\rVert', '\\lfloor': '\\rfloor', '\\lceil': '\\rceil',
};

/**
 * Closes every opened bracket pair: `\left(x\right?` (D7, a closing bracket
 * Backspace turned into a ghost) becomes `\left(x\right)`. A `\right?` with
 * no `\left` before it is left alone (it cannot be produced by editing).
 */
export function closeGhostFences(latex: string): string {
  if (typeof latex !== 'string' || !latex.includes('\\right?')) return latex ?? '';
  const tokenRe = /\\(left|right)\s*(\\[a-zA-Z]+|\\[{}|]|[^\sa-zA-Z\\])/g;
  const stack: string[] = [];
  return latex.replace(tokenRe, (whole: string, side: string, delim: string, offset: number) => {
    if (side === 'left') {
      stack.push(delim);
      return whole;
    }
    const open = stack.pop();
    if (delim !== '?' || open === undefined) return whole;
    const close = MATCHING_CLOSE[open] ?? (open === '.' || open === '?' ? '.' : open);
    // A command delimiter (`\rfloor`) must not run into a letter after it.
    const after = latex.slice(offset + whole.length);
    const spacer = /^\\[a-zA-Z]+$/.test(close) && /^[a-zA-Z]/.test(after) ? ' ' : '';
    return `\\right${close}${spacer}`;
  });
}

/**
 * Repairs bracket pairs that MathLive left half-open. MathLive writes a pair
 * with a missing side as `\left( ... \right.` (or `\left. ... \right)`), a
 * "ghost" fence drawn as a faint bracket. This turns every such half pair
 * into a plain bracket character and drops the null side, so the result is
 * always valid LaTeX: `\left(x+1\right.` becomes `(x+1`, never a lone
 * `\left(`. An opened pair (`\right?`, D7) is closed first; complete pairs
 * are left alone. Run at commit (blur, Enter), not while typing.
 *
 * History: the first version (2026-07-24) only deleted `\left.` and
 * `\right.`, which left `\left(x+1` behind; see docs/math-editing.md.
 */
export function materializeGhostFences(latex: string): string {
  if (typeof latex !== 'string' || !latex) return latex ?? '';
  latex = closeGhostFences(latex);

  const tokenRe = /\\(left|right)\s*(\\[a-zA-Z]+|\\[{}|]|[^\sa-zA-Z\\])/g;
  const tokens: { side: 'left' | 'right'; delim: string; start: number; end: number; plain?: boolean }[] = [];
  for (let m = tokenRe.exec(latex); m; m = tokenRe.exec(latex)) {
    tokens.push({ side: m[1] as 'left' | 'right', delim: m[2], start: m.index, end: m.index + m[0].length });
  }
  if (tokens.length === 0) return latex;

  // Match pairs; a pair with a null side, or a side with no partner, is plain.
  const stack: number[] = [];
  tokens.forEach((t, i) => {
    if (t.side === 'left') {
      stack.push(i);
      return;
    }
    const open = stack.pop();
    if (open === undefined) {
      t.plain = true;
      return;
    }
    if (tokens[open].delim === '.' || t.delim === '.') {
      tokens[open].plain = true;
      t.plain = true;
    }
  });
  stack.forEach((i) => (tokens[i].plain = true));

  let out = '';
  let last = 0;
  for (const t of tokens) {
    if (!t.plain) continue;
    out += latex.slice(last, t.start) + (t.delim === '.' ? '' : t.delim);
    last = t.end;
  }
  return out + latex.slice(last);
}

/**
 * Splits a LaTeX string by top-level commas (ignoring commas inside nested brackets/parens/braces).
 */
export function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let current = '';
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;

  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    const prevChar = i > 0 ? str[i - 1] : '';

    if (prevChar !== '\\') {
      if (char === '(') parenDepth++;
      else if (char === ')') parenDepth = Math.max(0, parenDepth - 1);
      else if (char === '[') bracketDepth++;
      else if (char === ']') bracketDepth = Math.max(0, bracketDepth - 1);
      else if (char === '{') braceDepth++;
      else if (char === '}') braceDepth = Math.max(0, braceDepth - 1);
    }

    if (char === ',' && parenDepth === 0 && bracketDepth === 0 && braceDepth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  if (current.trim() !== '') {
    parts.push(current.trim());
  }

  return parts;
}

/**
 * Normalizes opening and closing square brackets produced by MathLive.
 * Replaces \left\lbrack, \left[, \lbrack with [
 * Replaces \right\rbrack, \right], \rbrack with ]
 */
export function normalizeBracketLatex(str: string): string {
  if (typeof str !== 'string' || !str) return str ?? '';

  let result = str.trim();

  // Strip MathLive null ghost fences (\right., \left.)
  result = materializeGhostFences(result);

  // Strip bracket commands and fences
  result = result
    .replace(/\\left\s*\\lbrack\s*/g, '[')
    .replace(/\\right\s*\\rbrack\s*/g, ']')
    .replace(/\\left\s*\[\s*/g, '[')
    .replace(/\\right\s*\]\s*/g, ']')
    .replace(/\\lbrack\s*/g, '[')
    .replace(/\\rbrack\s*/g, ']');

  return result;
}

/**
 * Strips outer \begin{matrix} ... \end{matrix} wrappers if present.
 */
function unwrapMatrixEnvironment(str: string): string {
  const trimmed = str.trim();
  if (trimmed.startsWith('\\begin{matrix}') && trimmed.endsWith('\\end{matrix}')) {
    return trimmed.slice('\\begin{matrix}'.length, -'\\end{matrix}'.length).trim();
  }
  return trimmed;
}

/**
 * Checks if a string is enclosed in square brackets and extracts the inner string.
 */
export function stripOuterSquareBrackets(str: string): { inner: string; isBracketed: boolean } {
  const normalized = unwrapMatrixEnvironment(normalizeBracketLatex(str));

  if (normalized.startsWith('[') && normalized.endsWith(']') && normalized.length >= 2) {
    const inner = unwrapMatrixEnvironment(normalized.slice(1, -1));
    return { inner, isBracketed: true };
  }

  return { inner: normalized, isBracketed: false };
}

/**
 * Converts pmatrix / matrix or flat array LaTeX expressions into bmatrix (\begin{bmatrix} ... \end{bmatrix}).
 * Converts:
 *  - \begin{pmatrix} a & b \\ c & d \end{pmatrix} -> \begin{bmatrix} a & b \\ c & d \end{bmatrix}
 *  - [x, y] or \left[ x, y \right] -> \begin{bmatrix} x \\ y \end{bmatrix}
 *  - [[1, 2], [3, 4]] or \left[\left[1, 2\right], \left[3, 4\right]\right] -> \begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}
 */
export function convertVectorOrMatrixToBmatrix(latex: string): string {
  if (typeof latex !== 'string' || !latex.trim()) return latex ?? '';

  let result = latex.trim();

  // 1. Replace any pmatrix environment with bmatrix
  if (result.includes('\\begin{pmatrix}')) {
    result = result.replace(/\\begin\{pmatrix\}/g, '\\begin{bmatrix}').replace(/\\end\{pmatrix\}/g, '\\end{bmatrix}');
  }

  // 2. Replace \left[\begin{matrix} ... \end{matrix}\right] with \begin{bmatrix} ... \end{bmatrix} if it uses \\
  if (result.includes('\\begin{matrix}')) {
    if (result.includes('\\\\')) {
      result = result
        .replace(/\\left\s*(\[|\\lbrack)\s*\\begin\{matrix\}/g, '\\begin{bmatrix}')
        .replace(/\\end\{matrix\}\s*(\\right\s*)?(\]|\\rbrack)/g, '\\end{bmatrix}');
    }
  }

  // If already a valid bmatrix or vmatrix without unparsed commas, return
  if (result.includes('\\begin{bmatrix}') || result.includes('\\begin{vmatrix}')) {
    return result;
  }

  // 3. Check for flat array / vector format enclosed in outer square brackets
  const outerCheck = stripOuterSquareBrackets(result);
  if (!outerCheck.isBracketed || !outerCheck.inner) {
    return result;
  }

  const topLevelParts = splitTopLevelCommas(outerCheck.inner);
  if (topLevelParts.length <= 1) {
    return result; // Single scalar inside brackets like [x]
  }

  // Check if every top-level part is itself enclosed in square brackets (indicating a 2D matrix)
  const rowChecks = topLevelParts.map(part => stripOuterSquareBrackets(part));
  const is2DMatrix = rowChecks.every(check => check.isBracketed);

  if (is2DMatrix) {
    // 2D Matrix: [[a, b], [c, d]]
    const formattedRows = rowChecks.map(check => {
      const colParts = splitTopLevelCommas(check.inner);
      return colParts.join(' & ');
    });
    return `\\begin{bmatrix} ${formattedRows.join(' \\\\ ')} \\end{bmatrix}`;
  } else {
    // 1D Column Vector: [x, y] or [v_x, v_y, v_z]
    return `\\begin{bmatrix} ${topLevelParts.join(' \\\\ ')} \\end{bmatrix}`;
  }
}

