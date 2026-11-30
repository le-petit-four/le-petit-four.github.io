import { describe, it, expect } from 'vitest';
import { materializeGhostFences, closeGhostFences, convertVectorOrMatrixToBmatrix } from '../../src/apps/croissant/engine/latexUtils';

describe('latexUtils', () => {
  describe('materializeGhostFences', () => {
    it('returns empty or simple strings untouched', () => {
      expect(materializeGhostFences('')).toBe('');
      expect(materializeGhostFences('x + 1')).toBe('x + 1');
      expect(materializeGhostFences('\\sin(x)')).toBe('\\sin(x)');
    });

    // A half pair becomes a plain bracket: never a lone \\left( (2026-11-29).
    it('turns a pair with a null right side into a plain opening bracket', () => {
      expect(materializeGhostFences('\\left( x + 1 \\right.')).toBe('( x + 1 ');
    });

    it('turns a pair with a null left side into a plain closing bracket', () => {
      expect(materializeGhostFences('\\left. x + 1 \\right)')).toBe(' x + 1 )');
    });

    it('handles several half pairs, nested pairs and a lone \\left', () => {
      const input = '\\left[ \\begin{matrix} 1 & 2 \\\\ 3 & 4 \\end{matrix} \\right. + \\left. 5';
      const expected = '[ \\begin{matrix} 1 & 2 \\\\ 3 & 4 \\end{matrix}  +  5';
      expect(materializeGhostFences(input)).toBe(expected);
      expect(materializeGhostFences('\\left(\\left[x\\right]\\right.')).toBe('(\\left[x\\right]');
      expect(materializeGhostFences('\\left\\lbrace x\\right.')).toBe('\\lbrace x');
      expect(materializeGhostFences('\\left(x\\right)')).toBe('\\left(x\\right)');
    });

    it('never leaves a \\left without a \\right', () => {
      for (const input of ['\\left(x', '\\left(x\\right.', 'a\\left|b\\right.+\\left.c\\right)', '\\left(\\left(x\\right)']) {
        const out = materializeGhostFences(input);
        expect((out.match(/\\left/g) ?? []).length).toBe((out.match(/\\right/g) ?? []).length);
      }
    });
  });

  // D7: Backspace opens a pair as `\right?` (a ghost); it counts as closed.
  describe('closeGhostFences', () => {
    it('closes an opened pair with the matching bracket', () => {
      expect(closeGhostFences('\\sin\\left(x+1\\right?')).toBe('\\sin\\left(x+1\\right)');
      expect(closeGhostFences('\\left[x\\right?+\\left\\{y\\right?')).toBe('\\left[x\\right]+\\left\\{y\\right\\}');
      expect(closeGhostFences('\\left(\\left(x\\right?\\right)')).toBe('\\left(\\left(x\\right)\\right)');
    });

    it('keeps a command delimiter apart from a letter after it', () => {
      expect(closeGhostFences('\\left\\lfloor x\\right?y')).toBe('\\left\\lfloor x\\right\\rfloor y');
    });

    it('leaves other LaTeX alone', () => {
      expect(closeGhostFences('\\left(x\\right)')).toBe('\\left(x\\right)');
      expect(closeGhostFences('')).toBe('');
    });

    it('materializeGhostFences commits an opened pair as a closed one', () => {
      expect(materializeGhostFences('\\left(x\\right?')).toBe('\\left(x\\right)');
      expect(materializeGhostFences('\\left.x\\right?')).toBe('x');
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

