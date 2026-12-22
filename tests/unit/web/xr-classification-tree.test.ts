import { describe, expect, it } from 'vitest';
import type { TagResponse } from '../../../src/contracts/library.js';
import { treeRows } from '../../../src/web/capabilities/library/xr/classification/tree-rows.js';

// S-09: the classification tree as indented rows; a subtopic with two parents shows under both.
const tag = (id: string, parentIds: string[] = []): TagResponse => ({
  id,
  name: id,
  kind: null,
  parentIds,
  aliases: [],
});
const rows = (tags: TagResponse[]) => treeRows(tags).map((r) => `${r.depth}:${r.tag.id}`);

describe('the classification tree (S-09)', () => {
  it('nests each classification under every parent it has, with unique keys', () => {
    const tags = [
      tag('cardio'),
      tag('pharm'),
      tag('hf', ['cardio']),
      tag('drugs', ['hf', 'pharm']),
    ];
    expect(rows(tags)).toEqual(['0:cardio', '1:hf', '2:drugs', '0:pharm', '1:drugs']);
    const keys = treeRows(tags).map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('puts a classification whose parent is unknown at the top, and never loops', () => {
    expect(rows([tag('lost', ['gone'])])).toEqual(['0:lost']);
    expect(rows([tag('top'), tag('a', ['top', 'b']), tag('b', ['a'])])).toEqual([
      '0:top',
      '1:a',
      '2:b',
    ]);
    expect(treeRows([])).toEqual([]);
  });
});
