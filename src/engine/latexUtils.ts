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
