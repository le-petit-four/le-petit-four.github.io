import { describe, it, expect } from 'vitest';
import { isBaseView, viewSwitchDirection, type MainViewState } from '../../src/apps/croissant/components/viewSwitch';

const graph: MainViewState = { mainView: 'graph', showInspector: false, astLayoutMode: 'full' };
const split: MainViewState = { mainView: 'graph', showInspector: true, astLayoutMode: 'split' };
const astFull: MainViewState = { mainView: 'graph', showInspector: true, astLayoutMode: 'full' };
const cas: MainViewState = { mainView: 'sandbox', showInspector: false, astLayoutMode: 'full' };
const casOverSplit: MainViewState = { mainView: 'sandbox', showInspector: true, astLayoutMode: 'split' };

// The graph rose in like any other page when a page over it closed; it is
// the base page and should stay pinned.
describe('view switch layering', () => {
  it('treats the graph, with or without the split AST, as the base page', () => {
    expect(isBaseView(graph)).toBe(true);
    expect(isBaseView(split)).toBe(true);
    expect(isBaseView(astFull)).toBe(false);
    expect(isBaseView(cas)).toBe(false);
    expect(isBaseView(casOverSplit)).toBe(false);
  });

  it('opens pages over the graph and closes them back onto it', () => {
    expect(viewSwitchDirection(graph, cas)).toBe('from-base');
    expect(viewSwitchDirection(split, casOverSplit)).toBe('from-base');
    expect(viewSwitchDirection(graph, astFull)).toBe('from-base');
    expect(viewSwitchDirection(cas, graph)).toBe('to-base');
    expect(viewSwitchDirection(casOverSplit, split)).toBe('to-base');
    expect(viewSwitchDirection(astFull, split)).toBe('to-base');
  });

  it('swaps one page for another', () => {
    expect(viewSwitchDirection(cas, astFull)).toBe('swap');
    expect(viewSwitchDirection(astFull, cas)).toBe('swap');
  });
});
