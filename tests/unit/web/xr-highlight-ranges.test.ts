import { describe, expect, it } from 'vitest';
import {
  addHighlight,
  recolorHighlight,
  removeHighlight,
  removeTouching,
} from '../../../src/web/design-system/components/xr/study/highlight-ranges.js';
import type { Highlight } from '../../../src/web/design-system/components/xr/study/model.js';

const h = (id: string, start: number, end: number, color: Highlight['color'] = 'yellow') => ({
  id,
  field: 'stem',
  start,
  end,
  color,
});

describe('removing highlights', () => {
  it('removes the whole highlight when only part of it is selected', () => {
    // A long-press on iOS selects one word inside a highlighted sentence.
    const list = [h('a', 0, 40), h('b', 50, 60, 'blue')];
    expect(removeTouching(list, { field: 'stem', start: 10, end: 15 })).toEqual([
      h('b', 50, 60, 'blue'),
    ]);
  });

  it('removes every highlight a selection crosses and nothing else', () => {
    const list = [h('a', 0, 10), h('b', 10, 20, 'pink'), h('c', 30, 40)];
    expect(removeTouching(list, { field: 'stem', start: 5, end: 12 })).toEqual([h('c', 30, 40)]);
  });

  it('leaves other fields alone', () => {
    const other = { ...h('o', 0, 10), field: 'option:A' };
    expect(removeTouching([other], { field: 'stem', start: 0, end: 10 })).toEqual([other]);
  });

  it('removes a tapped highlight by id only', () => {
    const list = [h('a', 0, 10), h('b', 10, 20, 'pink')];
    expect(removeHighlight(list, 'a')).toEqual([h('b', 10, 20, 'pink')]);
    expect(removeHighlight(list, 'missing')).toEqual(list);
  });
});

describe('recolouring a highlight', () => {
  it('changes only the tapped highlight', () => {
    const list = [h('a', 0, 10), h('b', 20, 30)];
    expect(recolorHighlight(list, 'a', 'green')).toEqual([h('a', 0, 10, 'green'), h('b', 20, 30)]);
  });

  it('joins an adjacent highlight of the new colour', () => {
    const list = [h('a', 0, 10), h('b', 10, 20, 'green')];
    expect(recolorHighlight(list, 'a', 'green')).toEqual([h('a', 0, 20, 'green')]);
  });

  it('supports repeated add, recolour and remove cycles', () => {
    let list = addHighlight([], { field: 'stem', start: 0, end: 10 }, 'yellow', 'x');
    list = recolorHighlight(list, 'x', 'blue');
    list = removeHighlight(list, 'x');
    list = addHighlight(list, { field: 'stem', start: 0, end: 10 }, 'pink', 'y');
    expect(list).toEqual([h('y', 0, 10, 'pink')]);
  });
});
