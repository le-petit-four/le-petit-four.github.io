import type { ManifoldNode } from '../ast';

export interface DomainConstraint {
  type: 'non-zero' | 'strictly-positive' | 'non-negative';
  targetLatex: string;
  targetMathJS: string;
  description: string;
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
  originalLatex?: string;
  canonicalMathJSON?: any;
  canonicalMathJS: string;
  simplifiedMathJS: string;
  simplifiedLatex?: string;
  simplifiedNode: ManifoldNode;
  domainConstraints: DomainConstraint[];
  factorAnalysis: FactorAnalysis;
  pipelineStage: PipelineStage;
  plotType: 'explicit-y' | 'explicit-x' | 'implicit';
  evalString: string;
}
