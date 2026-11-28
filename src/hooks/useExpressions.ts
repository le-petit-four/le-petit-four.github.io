import { useState, useCallback, useRef, useEffect } from 'react';
import { MACARONS } from '../engine/colorUtils';
import { parseExpression, type ParseResult } from '../engine/evaluator';
import {
  applyEmptyCellBackspace,
  clearCellFocusRequest,
  planEmptyCellBackspace,
  withoutCell,
  type FocusRequest,
} from './emptyCellBackspace';

export type CellType = 'math' | 'text' | 'plain';

export interface BaseCellItem {
  id: string;
  type: CellType;
  visible: boolean;
  collapsed?: boolean;
  /** One-shot request for this (already mounted) cell to take focus. */
  focusRequest?: FocusRequest;
}

export interface MathCellItem extends BaseCellItem {
  type: 'math';
  latex: string;
  mathJSON: any;
  mathjsString?: string;
  evalString?: string;
  plotType?: 'explicit-y' | 'explicit-x' | 'implicit';
  color: string;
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
  /** Set when the cell is valid but shown only (not evaluated or drawn). */
  displayOnly?: string;
  /** Full parse result for the current latex, reused by the graph canvas. */
  parsed?: ParseResult;
}

export interface TextCellItem extends BaseCellItem {
  type: 'text';
  content: string;
  mode?: 'raw' | 'preview';
  isNew?: boolean;
  pinToCanvas?: boolean;
  canvasPosition?: [number, number];
}

export interface PlainCellItem extends BaseCellItem {
  type: 'plain';
  content: string;
  isNew?: boolean;
}

export type CellItem = MathCellItem | TextCellItem | PlainCellItem;

// Backward compatibility alias for existing components
export type ExpressionItem = CellItem;

/** Cell colours, in the order new cells take them: the macaron fillings. */
export const GRAPH_COLORS: string[] = MACARONS.map((m) => m.filling);

let cellIdCounter = 0;

/** Unique cell id. Generated outside state updaters so they stay pure. */
export function createCellId(): string {
  const uuid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : null;
  // randomUUID is unavailable in insecure contexts (plain http on a LAN IP).
  return uuid ?? `cell-${Date.now().toString(36)}-${(++cellIdCounter).toString(36)}`;
}

export function useExpressions(initialExpressions?: CellItem[]) {
  const [expressions, setExpressions] = useState<CellItem[]>(initialExpressions || [
    {
      id: '1',
      type: 'math',
      latex: 'y = \\sin(x)',
      mathJSON: ["Equal", "y", ["Sin", "x"]],
      mathjsString: '(y == sin(x))',
      evalString: 'sin(x)',
      plotType: 'explicit-y',
      color: GRAPH_COLORS[0],
      visible: true
    },
    {
      id: '2',
      type: 'math',
      latex: 'y = \\frac{x^2}{10}',
      mathJSON: ["Equal", "y", ["Divide", ["Power", "x", 2], 10]],
      mathjsString: '((x ^ 2) / 10)',
      evalString: '((x ^ 2) / 10)',
      plotType: 'explicit-y',
      color: GRAPH_COLORS[1],
      visible: true
    },
    {
      id: '3',
      type: 'math',
      latex: '\\begin{bmatrix} -y \\\\ -x \\end{bmatrix}',
      mathJSON: ["List", ["Negate", "y"], ["Negate", "x"]],
      mathjsString: '[-y, -x]',
      evalString: '[-y, -x]',
      color: GRAPH_COLORS[2],
      visible: false,
      isVector: true,
      isConstantVector: false,
      vectorRenderMode: 'field'
    }
  ]);

  const expressionsRef = useRef(expressions);
  useEffect(() => {
    expressionsRef.current = expressions;
  }, [expressions]);

  const updateExpression = useCallback((id: string, latex: string, mathJSON: any) => {
    const parseRes = parseExpression(mathJSON, latex);
    setExpressions(prev => prev.map(e =>
      e.id === id && e.type === 'math' ? {
        ...e,
        type: 'math',
        latex,
        mathJSON: mathJSON || parseRes.mathJSON || null,
        mathjsString: parseRes.mathjsString,
        evalString: parseRes.evalString,
        plotType: parseRes.plotType,
        error: parseRes.error,
        isMatrix: parseRes.isMatrix,
        isVector: parseRes.isVector,
        isConstantVector: parseRes.isConstantVector,
        displayOnly: parseRes.displayOnly,
        parsed: parseRes,
      } as MathCellItem : e
    ));
  }, []);

  const updateTextCell = useCallback((id: string, content: string, mode?: 'raw' | 'preview') => {
    setExpressions(prev => prev.map(e =>
      e.id === id && e.type === 'text' ? {
        ...e,
        content,
        mode: mode ?? e.mode ?? 'raw',
      } as TextCellItem : e
    ));
  }, []);

  const updatePlainCell = useCallback((id: string, content: string) => {
    setExpressions(prev => prev.map(e =>
      e.id === id && e.type === 'plain' ? {
        ...e,
        content,
      } as PlainCellItem : e
    ));
  }, []);

  const deleteExpression = useCallback((id: string) => {
    setExpressions(prev => withoutCell(prev, id));
  }, []);

  // Tokens are generated outside state updaters so the updaters stay pure.
  const focusTokenRef = useRef(0);

  /**
   * Backspace in an empty cell: deletes it and asks its neighbour to take
   * focus (see planEmptyCellBackspace). Returns false, and changes nothing,
   * when there is no neighbour (the only cell) or the id is unknown, so the
   * caller can leave the key event alone.
   */
  const deleteEmptyCellAndFocusNeighbour = useCallback((id: string): boolean => {
    const plan = planEmptyCellBackspace(expressionsRef.current.map(e => e.id), id);
    if (!plan) return false;
    const token = ++focusTokenRef.current;
    setExpressions(prev => applyEmptyCellBackspace(prev, id, token));
    return true;
  }, []);

  /** Clears a cell's focus request once its row has acted on it (or skipped it). */
  const clearFocusRequest = useCallback((id: string) => {
    setExpressions(prev => clearCellFocusRequest(prev, id));
  }, []);

  const toggleVisibility = useCallback((id: string) => {
    setExpressions(prev => prev.map(e => e.id === id ? { ...e, visible: !e.visible } : e));
  }, []);

  const setColor = useCallback((id: string, color: string) => {
    setExpressions(prev => prev.map(e => e.id === id ? (e.type === 'math' ? { ...e, color } : e) : e));
  }, []);

  const setVectorRenderMode = useCallback((id: string, mode: 'single' | 'field') => {
    setExpressions(prev => prev.map(e => e.id === id ? (e.type === 'math' ? { ...e, vectorRenderMode: mode } : e) : e));
  }, []);

  const setVectorLengthScale = useCallback((id: string, scale: number) => {
    setExpressions(prev => prev.map(e => e.id === id ? (e.type === 'math' ? { ...e, vectorLengthScale: scale } : e) : e));
  }, []);

  const setVectorColorMode = useCallback((id: string, mode: 'monochrome' | 'magnitude') => {
    setExpressions(prev => prev.map(e => e.id === id ? (e.type === 'math' ? { ...e, vectorColorMode: mode } : e) : e));
  }, []);

  const setVectorLengthMode = useCallback((id: string, mode: 'grid-relative' | 'absolute') => {
    setExpressions(prev => prev.map(e => e.id === id ? (e.type === 'math' ? { ...e, vectorLengthMode: mode } : e) : e));
  }, []);

  const setVectorNormalize = useCallback((id: string, normalize: boolean) => {
    setExpressions(prev => prev.map(e => e.id === id ? (e.type === 'math' ? { ...e, vectorNormalize: normalize } : e) : e));
  }, []);

  const addNewExpression = useCallback((
    insertAfterIndex?: number,
    initialContent: string = '',
    type: CellType = 'math'
  ) => {
    const newId = createCellId();
    setExpressions(prev => {

      let newItem: CellItem;

      if (type === 'text') {
        newItem = {
          id: newId,
          type: 'text',
          content: initialContent || '',
          visible: true,
          isNew: true
        };
      } else if (type === 'plain') {
        newItem = {
          id: newId,
          type: 'plain',
          content: initialContent || '',
          visible: true,
          isNew: true
        };
      } else {
        const mathCount = prev.filter(c => c.type === 'math').length;
        const newColor = GRAPH_COLORS[mathCount % GRAPH_COLORS.length];
        let isMatrix = false;
        let isVector = false;
        let isConstantVector = false;
        let plotType: 'explicit-y' | 'explicit-x' | 'implicit' | undefined = undefined;
        let mathjsString: string | undefined = undefined;
        let evalString: string | undefined = undefined;
        let error: string | undefined = undefined;
        let mathJSON: any = null;
        let parsed: ParseResult | undefined = undefined;

        if (initialContent) {
          const parseRes = parseExpression(null, initialContent);
          parsed = parseRes;
          mathJSON = parseRes.mathJSON || null;
          mathjsString = parseRes.mathjsString;
          evalString = parseRes.evalString;
          isMatrix = parseRes.isMatrix || false;
          isVector = parseRes.isVector || false;
          isConstantVector = parseRes.isConstantVector || false;
          plotType = parseRes.plotType;
          error = parseRes.error;
        }

        newItem = {
          id: newId,
          type: 'math',
          latex: initialContent,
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
          error,
          displayOnly: parsed?.displayOnly,
          parsed
        };
      }

      if (insertAfterIndex !== undefined) {
        const newExprs = [...prev];
        newExprs.splice(insertAfterIndex + 1, 0, newItem);
        return newExprs;
      } else {
        return [...prev, newItem];
      }
    });
  }, []);

  /** Inserts a new cell directly below the cell with the given id. */
  const addNewExpressionAfterId = useCallback((afterId: string, initialContent: string = '', type: CellType = 'math') => {
    // Resolve the index at call time from the latest committed list.
    const index = expressionsRef.current.findIndex(e => e.id === afterId);
    addNewExpression(index >= 0 ? index : undefined, initialContent, type);
  }, [addNewExpression]);

  /** Clears the one-shot `isNew` (autofocus) flag once the cell has received focus. */
  const markCellSeen = useCallback((id: string) => {
    setExpressions(prev => {
      if (!prev.some(e => e.id === id && e.isNew)) return prev;
      return prev.map(e => (e.id === id && e.isNew ? { ...e, isNew: false } : e));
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
    updateTextCell,
    updatePlainCell,
    deleteExpression,
    deleteEmptyCellAndFocusNeighbour,
    clearFocusRequest,
    toggleVisibility,
    setColor,
    setVectorRenderMode,
    setVectorLengthScale,
    setVectorColorMode,
    setVectorLengthMode,
    setVectorNormalize,
    addNewExpression,
    addNewExpressionAfterId,
    markCellSeen,
    reorderExpressions
  };
}

