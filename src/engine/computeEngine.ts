import { ComputeEngine } from '@cortex-js/compute-engine';

/**
 * Single shared Cortex-JS ComputeEngine instance.
 *
 * Constructing a ComputeEngine is expensive (it builds the full standard
 * library dictionary), so every module that needs to parse LaTeX must import
 * this singleton rather than instantiating its own.
 */
export const ce = new ComputeEngine();
