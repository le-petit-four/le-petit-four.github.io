import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function listSources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? listSources(p) : /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}

describe('B5: a single ComputeEngine instance', () => {
  it('is constructed only in src/engine/computeEngine.ts', () => {
    const offenders = listSources(join(__dirname, '../../src'))
      .filter((p) => !p.endsWith(join('engine', 'computeEngine.ts')))
      .filter((p) => /new\s+ComputeEngine\s*\(/.test(readFileSync(p, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
