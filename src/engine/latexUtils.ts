/**
 * Utility functions for parsing, cleaning, and transforming LaTeX expressions.
 */

/**
 * Strips MathLive null ghost delimiters (\right., \left.) so unfinished brackets
 * typed by the user (e.g. [[1, 2, [3, 4]]) are left as-is without force-autocompleting
 * or appending synthetic trailing brackets. All brackets remain 100% visible and
 * consistent in solid text color.
 */
export function materializeGhostFences(latex: string): string {
  if (typeof latex !== 'string' || !latex) return latex ?? '';

  return latex
    .replace(/\\right\./g, '')
    .replace(/\\left\./g, '');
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

