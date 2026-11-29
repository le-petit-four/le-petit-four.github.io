import { ComputeEngine } from '@cortex-js/compute-engine';

/**
 * Single shared Cortex-JS ComputeEngine instance.
 *
 * Constructing a ComputeEngine is expensive (it builds the full standard
 * library dictionary), so every module that needs to parse LaTeX must import
 * this singleton rather than instantiating its own.
 */
export const ce = new ComputeEngine();

/**
 * Functions Cortex has no LaTeX entry for. Without a declaration,
 * `\operatorname{erf}(x)` parses as the product `erf * x`; declared, it parses
 * as `["erf", "x"]`, which `mathJSONToMathJS` maps.
 */
export const DECLARED_FUNCTIONS = ['erf', 'erfc', 'arccot'] as const;
for (const name of DECLARED_FUNCTIONS) ce.declare(name, 'function');
