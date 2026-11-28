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
  args: ExprNode[];
}

export interface FunctionNode {
  type: 'Function';
  fn: string;
  args: ExprNode[];
}

export interface AssignmentNode {
  type: 'Assignment';
  name: string;
  value: ExprNode;
}

export interface MatrixNode {
  type: 'Matrix';
  elements: ExprNode[][];
}

export interface EquationNode {
  type: 'Equation';
  left: ExprNode;
  right: ExprNode;
}

export type ExprNode = ConstantNode | SymbolNode | OperatorNode | FunctionNode | AssignmentNode | MatrixNode | EquationNode;

// Future Expansion:
// export interface GeometryNode extends BaseNode { type: 'Point' | 'Line'; ... }
// export interface SetNode extends BaseNode { type: 'Set'; elements: ExprNode[]; }
