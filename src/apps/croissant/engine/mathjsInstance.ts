import { create, all } from 'mathjs';

/**
 * The app's mathjs instance. Use `parse` and `compile` from here, not from
 * 'mathjs', so expressions can call the functions registered below.
 *
 * sinc(x) = sin(x) / x, continuous at 0 (no hole, unlike a literal quotient).
 * Unnormalised, as Cortex's `Sinc` and the shader's `m_sinc`.
 */
export const math = create(all);

math.import({
  sinc: (x: number) => (x === 0 ? 1 : Math.sin(x) / x),
});

export const parse = math.parse;
export const compile = math.compile;
