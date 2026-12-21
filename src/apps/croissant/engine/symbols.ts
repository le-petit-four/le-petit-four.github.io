import type { MathNode, SymbolNode } from 'mathjs';

/**
 * Names of the symbols a mathjs expression reads, in order of first
 * appearance. Function names are not symbols: `sin(x)` reads only `x`.
 *
 * Classification asks this instead of sampling values, since a sample can
 * agree by accident (`sin(20 pi x)` is zero at every half-integer).
 */
export function symbolsOf(node: MathNode): string[] {
  const names: string[] = [];
  node.traverse((child, path) => {
    // @ts-expect-error mathjs node types
    if (!child.isSymbolNode || path === 'fn') return;
    const name = (child as SymbolNode).name;
    if (!names.includes(name)) names.push(name);
  });
  return names;
}

/** True if the expression reads the symbol `name` anywhere. */
export function dependsOn(node: MathNode, name: string): boolean {
  return symbolsOf(node).includes(name);
}
