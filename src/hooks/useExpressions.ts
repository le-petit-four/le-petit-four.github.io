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
  isVector?: boolean;
  isConstantVector?: boolean;
  vectorRenderMode?: 'single' | 'field';
  vectorLengthScale?: number;
  vectorColorMode?: 'monochrome' | 'magnitude';
  vectorLengthMode?: 'grid-relative' | 'absolute';
  vectorNormalize?: boolean;
}

export const GRAPH_COLORS = ['#c74440', '#2d70b3', '#388c46', '#6042a6', '#000000', '#f19e38'];

export function useExpressions(initialExpressions?: ExpressionItem[]) {
  const [expressions, setExpressions] = useState<ExpressionItem[]>(initialExpressions || [
    { id: '1', latex: 'y = \\sin(x)', mathJSON: ["Equal", "y", ["Sin", "x"]], mathjsString: '(y == sin(x))', evalString: 'sin(x)', plotType: 'explicit-y', color: GRAPH_COLORS[0], visible: true },
    { id: '2', latex: 'y = \\frac{x^2}{10}', mathJSON: ["Equal", "y", ["Divide", ["Power", "x", 2], 10]], mathjsString: '(y == ((x ^ 2) / 10))', evalString: '((x ^ 2) / 10)', plotType: 'explicit-y', color: GRAPH_COLORS[1], visible: true },
    { id: '3', latex: '\\begin{bmatrix} -y \\\\ -x \\end{bmatrix}', mathJSON: ["List", ["Negate", "y"], ["Negate", "x"]], mathjsString: '[-y, -x]', evalString: '[-y, -x]', color: GRAPH_COLORS[2], visible: false, isVector: true, isConstantVector: false, vectorRenderMode: 'field' }
  ]);

  const updateExpression = useCallback((id: string, latex: string, mathJSON: any) => {
    const parseRes = parseExpression(mathJSON, latex);
    setExpressions(prev => prev.map(e =>
      e.id === id ? {
        ...e,
        latex,
        mathJSON: mathJSON || parseRes.mathJSON || null,
        mathjsString: parseRes.mathjsString,
        evalString: parseRes.evalString,
        plotType: parseRes.plotType,
        error: parseRes.error,
        isMatrix: parseRes.isMatrix,
        isVector: parseRes.isVector,
        isConstantVector: parseRes.isConstantVector,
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

  const setVectorRenderMode = useCallback((id: string, mode: 'single' | 'field') => {
    setExpressions(prev => prev.map(e => e.id === id ? { ...e, vectorRenderMode: mode } : e));
  }, []);

  const setVectorLengthScale = useCallback((id: string, scale: number) => {
    setExpressions(prev => prev.map(e => e.id === id ? { ...e, vectorLengthScale: scale } : e));
  }, []);

  const setVectorColorMode = useCallback((id: string, mode: 'monochrome' | 'magnitude') => {
    setExpressions(prev => prev.map(e => e.id === id ? { ...e, vectorColorMode: mode } : e));
  }, []);

  const setVectorLengthMode = useCallback((id: string, mode: 'grid-relative' | 'absolute') => {
    setExpressions(prev => prev.map(e => e.id === id ? { ...e, vectorLengthMode: mode } : e));
  }, []);

  const setVectorNormalize = useCallback((id: string, normalize: boolean) => {
    setExpressions(prev => prev.map(e => e.id === id ? { ...e, vectorNormalize: normalize } : e));
  }, []);

  const addNewExpression = useCallback((insertAfterIndex?: number, initialLatex: string = '') => {
    setExpressions(prev => {
      const newId = Date.now().toString();
      const newColor = GRAPH_COLORS[prev.length % GRAPH_COLORS.length];

      let isMatrix = false;
      let isVector = false;
      let isConstantVector = false;
      let plotType: 'explicit-y' | 'explicit-x' | 'implicit' | undefined = undefined;
      let mathjsString: string | undefined = undefined;
      let evalString: string | undefined = undefined;
      let error: string | undefined = undefined;
      let mathJSON: any = null;

      if (initialLatex) {
        const parseRes = parseExpression(null, initialLatex);
        mathJSON = parseRes.mathJSON || null;
        mathjsString = parseRes.mathjsString;
        evalString = parseRes.evalString;
        isMatrix = parseRes.isMatrix || false;
        isVector = parseRes.isVector || false;
        isConstantVector = parseRes.isConstantVector || false;
        plotType = parseRes.plotType;
        error = parseRes.error;
      }

      const newItem: ExpressionItem = {
        id: newId,
        latex: initialLatex,
        mathJSON,
        mathjsString,
        evalString,
        color: newColor,
        visible: true,
        isNew: true,
        isMatrix,
        isVector,
        isConstantVector,
        plotType,
        error
      };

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
    setVectorRenderMode,
    setVectorLengthScale,
    setVectorColorMode,
    setVectorLengthMode,
    setVectorNormalize,
    addNewExpression,
    reorderExpressions
  };
}
