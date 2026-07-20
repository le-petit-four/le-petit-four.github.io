export interface BaseNode {
  type: string;
}

export interface ConstantNode {
  type: 'Constant';
  value: number;
}

export interface SymbolNode {
  type: 'Symbol';
  name: string;
}

export interface OperatorNode {
  type: 'Operator';
  operator: string;
  args: ManifoldNode[];
}

export interface FunctionNode {
  type: 'Function';
  fn: string;
  args: ManifoldNode[];
}

export interface AssignmentNode {
  type: 'Assignment';
  name: string;
  value: ManifoldNode;
}

export interface MatrixNode {
  type: 'Matrix';
  elements: ManifoldNode[][];
}

export interface EquationNode {
  type: 'Equation';
  left: ManifoldNode;
  right: ManifoldNode;
}

export type ManifoldNode = ConstantNode | SymbolNode | OperatorNode | FunctionNode | AssignmentNode | MatrixNode | EquationNode;

// Future Expansion:
// export interface GeometryNode extends BaseNode { type: 'Point' | 'Line'; ... }
// export interface SetNode extends BaseNode { type: 'Set'; elements: ManifoldNode[]; }
