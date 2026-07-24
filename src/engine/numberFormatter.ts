export interface ScientificNotationOptions {
  enableScientificNotation?: boolean;
  scientificNotationThreshold?: number; // e.g. 1000, 10000, 100000, 1000000
  maxDecimals?: number;
}

export const DEFAULT_SCIENTIFIC_OPTIONS: Required<ScientificNotationOptions> = {
  enableScientificNotation: true,
  scientificNotationThreshold: 1000,
  maxDecimals: 4,
};

/**
 * Generalized number formatting helper for axis labels, coordinates, tooltips, and inspectors.
 * Formats numbers into standard decimal or scientific notation based on configurable settings.
 */
export function formatNumber(
  val: number,
  options?: ScientificNotationOptions
): string {
  if (Number.isNaN(val)) return 'NaN';
  if (!Number.isFinite(val)) return val > 0 ? 'Infinity' : '-Infinity';

  const enable = options?.enableScientificNotation ?? DEFAULT_SCIENTIFIC_OPTIONS.enableScientificNotation;
  const threshold = options?.scientificNotationThreshold ?? DEFAULT_SCIENTIFIC_OPTIONS.scientificNotationThreshold;
  const maxDecimals = options?.maxDecimals ?? DEFAULT_SCIENTIFIC_OPTIONS.maxDecimals;

  const absVal = Math.abs(val);
  if (absVal === 0) return '0';

  const lowerThreshold = threshold > 0 ? 1 / threshold : 1e-3;

  // Determine if scientific notation should be used
  const useScientific = enable && (absVal >= threshold || absVal <= lowerThreshold);

  if (useScientific) {
    const expStr = val.toExponential(maxDecimals);
    const parts = expStr.split('e');
    if (parts.length === 2) {
      const mantissa = parseFloat(parts[0]).toString();
      const expNum = parseInt(parts[1], 10);
      return `${mantissa}e${expNum >= 0 ? '+' : ''}${expNum}`;
    }
  }

  // Standard decimal representation with maxDecimals, eliminating redundant trailing zeros
  const fixedStr = val.toFixed(maxDecimals);
  const cleanDecimal = parseFloat(fixedStr).toString();

  // Avoid "-0" output from floating point rounding
  return cleanDecimal === '-0' ? '0' : cleanDecimal;
}
