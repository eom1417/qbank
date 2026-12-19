import { describe, expect, it } from 'vitest';
import {
  highlightAt,
  optionTextStart,
  parseRichText,
  segmentsOf,
} from '../../../src/web/capabilities/exam-ui/rich-text.js';

const LAB =
  'A woman of 40.\n| Laboratory Test | Result |\n| Calcium | 9.4 mg/dL (2.35 mmol/L) |\nWhat next?';

describe('laying out a stored question text (DF-17)', () => {
  it('makes each line a paragraph and skips blank lines, offsets in the raw text', () => {
    const text = 'First line.\n\n  Second line.';
    const blocks = parseRichText(text);
    expect(blocks).toEqual([
      { kind: 'paragraph', piece: { start: 0, text: 'First line.' } },
      { kind: 'paragraph', piece: { start: 15, text: 'Second line.' } },
    ]);
    expect(text.slice(15, 27)).toBe('Second line.');
  });

  it('makes a run of framed lines a table with its first row as the header', () => {
    const [first, table, last] = parseRichText(LAB);
    expect(first).toMatchObject({ kind: 'paragraph', piece: { text: 'A woman of 40.' } });
    expect(table).toMatchObject({
      kind: 'table',
      header: [{ text: 'Laboratory Test' }, { text: 'Result' }],
      rows: [[{ text: 'Calcium' }, { text: '9.4 mg/dL (2.35 mmol/L)' }]],
    });
    const cell = table?.kind === 'table' ? table.rows[0]?.[1] : undefined;
    expect(LAB.slice(cell?.start, (cell?.start ?? 0) + (cell?.text.length ?? 0))).toBe(
      '9.4 mg/dL (2.35 mmol/L)',
    );
    expect(last).toMatchObject({ kind: 'paragraph', piece: { text: 'What next?' } });
  });

  it('keeps a line with a "|" not at both ends, and a lone framed line, as text', () => {
    expect(parseRichText('Ratio | 2:1\n| alone |').map((b) => b.kind)).toEqual([
      'paragraph',
      'paragraph',
    ]);
  });

  it('drops a Markdown rule row and leaves framed lines as text when tables are off', () => {
    const table = parseRichText('| a | b |\n|---|---|\n| 1 | 2 |')[0];
    expect(table).toMatchObject({ kind: 'table', rows: [[{ text: '1' }, { text: '2' }]] });
    expect(parseRichText('| a |\n| b |', { tables: false })).toHaveLength(2);
  });

  it('starts from an offset, so a repeated option letter is left out', () => {
    const option = { letter: 'A', label: 'A.', text: 'A. Hypercalcaemia' };
    const from = optionTextStart(option);
    expect(from).toBe(3);
    expect(parseRichText(option.text, { from })).toEqual([
      { kind: 'paragraph', piece: { start: 3, text: 'Hypercalcaemia' } },
    ]);
    expect(optionTextStart({ letter: 'B', label: 'B.', text: 'Both are right' })).toBe(0);
  });
});

describe('highlight segments (STU-04)', () => {
  it('cuts a piece at highlight edges and marks the covered parts', () => {
    const piece = { start: 10, text: 'abcdefghij' };
    expect(
      segmentsOf(piece, [
        { start: 12, end: 15 },
        { start: 18, end: 40 },
      ]),
    ).toEqual([
      { start: 10, text: 'ab', marked: false },
      { start: 12, text: 'cde', marked: true },
      { start: 15, text: 'fgh', marked: false },
      { start: 18, text: 'ij', marked: true },
    ]);
    expect(segmentsOf(piece, [])).toEqual([{ ...piece, marked: false }]);
  });

  it('finds the highlight under an offset in its own field only', () => {
    const list = [
      { id: 'a', field: 'stem', start: 2, end: 5 },
      { id: 'b', field: 'option:A', start: 0, end: 9 },
    ];
    expect(highlightAt(list, 'stem', 4)?.id).toBe('a');
    expect(highlightAt(list, 'stem', 5)).toBeUndefined();
    expect(highlightAt(list, 'case', 3)).toBeUndefined();
  });
});
