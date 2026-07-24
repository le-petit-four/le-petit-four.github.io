import { describe, it, expect } from 'vitest';
import { materializeGhostFences } from '../../src/engine/latexUtils';

describe('latexUtils', () => {
  describe('materializeGhostFences', () => {
    it('returns empty or simple strings untouched', () => {
      expect(materializeGhostFences('')).toBe('');
      expect(materializeGhostFences('x + 1')).toBe('x + 1');
      expect(materializeGhostFences('\\sin(x)')).toBe('\\sin(x)');
    });

    it('strips MathLive null right ghost fence \\right.', () => {
      expect(materializeGhostFences('\\left( x + 1 \\right.')).toBe('\\left( x + 1 ');
    });

    it('strips MathLive null left ghost fence \\left.', () => {
      expect(materializeGhostFences('\\left. x + 1 \\right)')).toBe(' x + 1 \\right)');
    });

    it('handles multiple null ghost fences in complex matrix/bracket structures', () => {
      const input = '\\left[ \\begin{matrix} 1 & 2 \\\\ 3 & 4 \\end{matrix} \\right. + \\left. 5';
      const expected = '\\left[ \\begin{matrix} 1 & 2 \\\\ 3 & 4 \\end{matrix}  +  5';
      expect(materializeGhostFences(input)).toBe(expected);
    });
  });
});
