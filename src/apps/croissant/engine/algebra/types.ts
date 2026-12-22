import type { MathNode } from 'mathjs';
import type { ExprNode } from '../ast';

export interface DomainConstraint {
  type: 'non-zero' | 'strictly-positive' | 'non-negative' | 'real-power';
  /** For a variable power, test the base and exponent together. */
  exponentMathJS?: string;
  targetLatex: string;
  targetMathJS: string;
  description: string;
  /**
   * mathjs string of the tested expression (the denominator, the log
   * argument, the square root argument), so either back end can test it.
   */
  testedMathJS: string;
  forbiddenVar?: string;
  forbiddenValue?: number;
}

export interface FactorAnalysis {
  canceledFactors: string[];
  preservedFactors: string[];
  hasPositiveExponentialFactor: boolean;
}

export type PipelineStage = 'explicit-fast-path' | 'layer-1-cas-simplified' | 'layer-2-implicit-quadtree';

export interface AlgebraTransformationResult {
  sourceNode: MathNode;
  originalLatex?: string;
  canonicalMathJSON?: any;
  canonicalMathJS: string;
  simplifiedMathJS: string;
  simplifiedLatex?: string;
  simplifiedNode: ExprNode;
  domainConstraints: DomainConstraint[];
  factorAnalysis: FactorAnalysis;
  pipelineStage: PipelineStage;
  plotType: 'explicit-y' | 'explicit-x' | 'implicit';
  evalString: string;
}
