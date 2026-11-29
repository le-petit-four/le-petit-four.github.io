import { describe, it, expect } from 'vitest';
import { transformEquation, extractDomainConstraints, cancelPositiveExponentialFactors } from '../../src/apps/croissant/engine/algebra';
import { parse } from 'mathjs';

describe('Algebra Engine & Symbolic Transformation Pipeline', () => {
  describe('Exponential & Positive Term Factor Cancellation', () => {
    it('cancels strictly positive exponential factor in y * e^x = e^x', () => {
      const parsed = parse('(y * e^x) - (e^x)');
      const { node, analysis } = cancelPositiveExponentialFactors(parsed);

      expect(analysis.hasPositiveExponentialFactor).toBe(true);
      expect(analysis.canceledFactors).toContain('e ^ x');
      expect(node.toString()).toBe('y - 1');
    });

    it('cancels strictly positive polynomial factor in y * (x^2 + 1) = x^2 + 1', () => {
      const res = transformEquation('(y * (x^2 + 1)) == (x^2 + 1)', 'y \\cdot (x^2 + 1) = x^2 + 1');
      expect(res.simplifiedMathJS).toBe('y == 1');
    });

    it('preserves non-positive factor variable branches like y * x = x', () => {
      const parsed = parse('(y * x) - x');
      const { analysis } = cancelPositiveExponentialFactors(parsed);
      expect(analysis.hasPositiveExponentialFactor).toBe(false);
      expect(analysis.canceledFactors.length).toBe(0);
    });
  });

  describe('Domain Constraint Extraction & Linear Equation Solving', () => {
    it('extracts non-zero domain restriction for division by x', () => {
      const node = parse('y / x');
      const constraints = extractDomainConstraints(node);
      
      expect(constraints.length).toBe(1);
      expect(constraints[0].type).toBe('non-zero');
      expect(constraints[0].forbiddenVar).toBe('x');
      expect(constraints[0].forbiddenValue).toBe(0);
    });

    it('solves linear denominator x + 1 != 0 to x != -1 in (x+1)/(x+1)', () => {
      const node = parse('(x + 1) / (x + 1)');
      const constraints = extractDomainConstraints(node);

      expect(constraints.length).toBe(1);
      expect(constraints[0].type).toBe('non-zero');
      expect(constraints[0].forbiddenVar).toBe('x');
      expect(constraints[0].forbiddenValue).toBe(-1);
      expect(constraints[0].targetMathJS).toBe('x != -1');
    });

    it('extracts strictly positive domain restriction for logarithms', () => {
      const node = parse('log(x)');
      const constraints = extractDomainConstraints(node);

      expect(constraints.length).toBe(1);
      expect(constraints[0].type).toBe('strictly-positive');
      expect(constraints[0].targetMathJS).toBe('x > 0');
    });

    it('extracts non-negative domain restriction for square roots', () => {
      const node = parse('sqrt(x - 2)');
      const constraints = extractDomainConstraints(node);

      expect(constraints.length).toBe(1);
      expect(constraints[0].type).toBe('non-negative');
      expect(constraints[0].targetMathJS).toBe('x - 2 >= 0');
    });
  });

  describe('Pipeline Stage Classification', () => {
    it('classifies y = sin(x) as explicit-fast-path', () => {
      const res = transformEquation('y == sin(x)', 'y = \\sin(x)');
      expect(res.pipelineStage).toBe('explicit-fast-path');
      expect(res.plotType).toBe('explicit-y');
    });

    it('classifies y * e^x = e^x as layer-1-cas-simplified and explicit-y path y = 1', () => {
      const res = transformEquation('(y * e^x) == (e^x)', 'y \\cdot e^x = e^x');
      expect(res.pipelineStage).toBe('layer-1-cas-simplified');
      expect(res.simplifiedMathJS).toBe('y == 1');
      expect(res.plotType).toBe('explicit-y');
    });

    it('classifies sin(x * y) = cos(x + y) as layer-2-implicit-quadtree', () => {
      const res = transformEquation('sin(x * y) == cos(x + y)');
      expect(res.pipelineStage).toBe('layer-2-implicit-quadtree');
      expect(res.plotType).toBe('implicit');
    });
  });
});
