import { describe, it, expect } from 'vitest';
import { materializeGhostFences, convertVectorOrMatrixToBmatrix } from '../../src/apps/croissant/engine/latexUtils';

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

  describe('convertVectorOrMatrixToBmatrix', () => {
    it('converts pmatrix environment to bmatrix', () => {
      expect(convertVectorOrMatrixToBmatrix('\\begin{pmatrix} -y \\\\ x \\end{pmatrix}'))
        .toBe('\\begin{bmatrix} -y \\\\ x \\end{bmatrix}');
    });

    it('converts flat bracketed 1D vector [x, y] to stacked bmatrix', () => {
      expect(convertVectorOrMatrixToBmatrix('[x, y]'))
        .toBe('\\begin{bmatrix} x \\\\ y \\end{bmatrix}');
      expect(convertVectorOrMatrixToBmatrix('\\left[ -y, x \\right]'))
        .toBe('\\begin{bmatrix} -y \\\\ x \\end{bmatrix}');
      expect(convertVectorOrMatrixToBmatrix('\\left\\lbrack x, y \\right\\rbrack'))
        .toBe('\\begin{bmatrix} x \\\\ y \\end{bmatrix}');
      expect(convertVectorOrMatrixToBmatrix('\\left[ \\begin{matrix} x, y \\end{matrix} \\right]'))
        .toBe('\\begin{bmatrix} x \\\\ y \\end{bmatrix}');
      expect(convertVectorOrMatrixToBmatrix('[x, y, z]'))
        .toBe('\\begin{bmatrix} x \\\\ y \\\\ z \\end{bmatrix}');
    });

    it('converts flat 2D matrix [[1, 2], [3, 4]] to bmatrix', () => {
      expect(convertVectorOrMatrixToBmatrix('[[1, 2], [3, 4]]'))
        .toBe('\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}');
      expect(convertVectorOrMatrixToBmatrix('\\left[ \\left[ 1, 2 \\right], \\left[ 3, 4 \\right] \\right]'))
        .toBe('\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}');
      expect(convertVectorOrMatrixToBmatrix('\\left[ \\begin{matrix} \\left[ 1, 2 \\right], \\left[ 3, 4 \\right] \\end{matrix} \\right]'))
        .toBe('\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}');
    });

    it('leaves scalar expressions untouched', () => {
      expect(convertVectorOrMatrixToBmatrix('y = \\sin(x)')).toBe('y = \\sin(x)');
      expect(convertVectorOrMatrixToBmatrix('x^2 + y^2')).toBe('x^2 + y^2');
    });
  });
});

