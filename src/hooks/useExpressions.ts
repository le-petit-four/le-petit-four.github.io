import { useState, useCallback } from 'react';
import { parseExpression } from '../engine/evaluator';

export interface ExpressionItem {
  id: string;
  latex: string;
  mathJSON: any;
  mathjsString?: string;
  evalString?: string;
  plotType?: 'explicit-y' | 'explicit-x' | 'implicit';
  color: string;
  visible: boolean;
  isNew?: boolean;
  error?: string;
  isMatrix?: boolean;
}

export const GRAPH_COLORS = ['#c74440', '#2d70b3', '#388c46', '#6042a6', '#000000', '#f19e38'];

export function useExpressions(initialExpressions?: ExpressionItem[]) {
  const [expressions, setExpressions] = useState<ExpressionItem[]>(initialExpressions || [
    { id: '1', latex: 'y = \\sin(x)', mathJSON: ["Equal", "y", ["Sin", "x"]], mathjsString: '(y == sin(x))', evalString: 'sin(x)', plotType: 'explicit-y', color: GRAPH_COLORS[0], visible: true },
    { id: '2', latex: 'y = \\frac{x^2}{10}', mathJSON: ["Equal", "y", ["Divide", ["Power", "x", 2], 10]], mathjsString: '(y == ((x ^ 2) / 10))', evalString: '((x ^ 2) / 10)', plotType: 'explicit-y', color: GRAPH_COLORS[1], visible: true }
  ]);

  const updateExpression = useCallback((id: string, latex: string, mathJSON: any) => {
    const parseRes = parseExpression(mathJSON);
    setExpressions(prev => prev.map(e =>
      e.id === id ? {
        ...e,
        latex,
        mathJSON,
        mathjsString: parseRes.mathjsString,
        evalString: parseRes.evalString,
        plotType: parseRes.plotType,
        error: parseRes.error,
        isMatrix: parseRes.isMatrix
      } : e
    ));
  }, []);

  const deleteExpression = useCallback((id: string) => {
    setExpressions(prev => prev.filter(e => e.id !== id));
  }, []);

  const toggleVisibility = useCallback((id: string) => {
    setExpressions(prev => prev.map(e => e.id === id ? { ...e, visible: !e.visible } : e));
  }, []);

  const setColor = useCallback((id: string, color: string) => {
    setExpressions(prev => prev.map(e => e.id === id ? { ...e, color } : e));
  }, []);

  const addNewExpression = useCallback((insertAfterIndex?: number) => {
    setExpressions(prev => {
      const newId = Date.now().toString();
      const newColor = GRAPH_COLORS[prev.length % GRAPH_COLORS.length];
      const newItem: ExpressionItem = { id: newId, latex: '', mathJSON: null, color: newColor, visible: true, isNew: true };

      if (insertAfterIndex !== undefined) {
        const newExprs = [...prev];
        newExprs.splice(insertAfterIndex + 1, 0, newItem);
        return newExprs;
      } else {
        return [...prev, newItem];
      }
    });
  }, []);

  const reorderExpressions = useCallback((oldIndex: number, newIndex: number) => {
    setExpressions(prev => {
      const result = Array.from(prev);
      const [removed] = result.splice(oldIndex, 1);
      result.splice(newIndex, 0, removed);
      return result;
    });
  }, []);

  return {
    expressions,
    setExpressions,
    updateExpression,
    deleteExpression,
    toggleVisibility,
    setColor,
    addNewExpression,
    reorderExpressions
  };
}
