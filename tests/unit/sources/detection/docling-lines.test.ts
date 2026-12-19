import { describe, expect, it } from 'vitest';
import type {
  DoclingDocument,
  DoclingItem,
} from '../../../../src/server/capabilities/sources/adapters/docling.js';
import { parseStext } from '../../../../src/server/capabilities/sources/adapters/stext.js';
import {
  doclingPageLines,
  runningTexts,
} from '../../../../src/server/capabilities/sources/detection/lines/docling-lines.js';
import type {
  PageText,
  PageWord,
} from '../../../../src/server/capabilities/sources/domain/page.js';

// The document engine's lines (owner decision 2026-12-19): each Docling block keeps the PDF's
// own lines, tables become one row per line, and nothing on the page is ever dropped.

const word = (text: string, x: number, y: number, nativeLine: number): PageWord => ({
  text,
  box: { x0: x, y0: y, x1: x + 30, y1: y + 10 },
  font: null,
  nativeLine,
});

const page = (words: PageWord[], number = 1): PageText => ({
  page: number,
  width: 612,
  height: 792,
  words,
});

const text = (label: string, y0: number, y1: number, body: string, onPage = 1): DoclingItem => ({
  kind: 'text',
  label,
  page: onPage,
  box: { x0: 0, y0, x1: 400, y1 },
  text: body,
});

/** A page-reading line of one word, as the device-note lines come. */
const drafted = (one: PageWord) => ({
  line: { page: 1, text: one.text, box: one.box, words: [one], rtl: false, start: one.box.x0 },
  source: 'text' as const,
  unitId: 'u',
  confidence: null,
  deviceNote: false,
  rank: 0,
  sub: 0,
});

const texts = (lines: ReturnType<typeof doclingPageLines>) => (lines ?? []).map((l) => l.line.text);

describe('the engine lines of a page', () => {
  it("keeps each block's native lines, never regrouping words across them", () => {
    const words = [
      word('Which', 10, 100, 0),
      word('drug', 50, 100, 0),
      word('is', 10, 112, 1),
      word('best?', 50, 112, 1),
    ];
    const lines = doclingPageLines(
      page(words),
      [text('text', 95, 125, 'Which drug is best?')],
      new Set(),
      [],
    );
    expect(texts(lines)).toEqual(['Which drug', 'is best?']);
    expect(new Set(lines?.map((l) => l.block))).toEqual(new Set(['d1-0']));
  });

  it('joins a native line written apart on the same baseline, left to right', () => {
    const words = [word('health', 10, 100, 0), word('(Figure', 80, 100, 2), word('Of', 10, 130, 1)];
    const items = [text('text', 95, 140, 'health (Figure Of')];
    expect(texts(doclingPageLines(page(words), items, new Set(), []))).toEqual([
      'health (Figure',
      'Of',
    ]);
  });

  it('puts a stray punctuation line after the text on its baseline', () => {
    const words = [word('.', 5, 100, 1), word('A.x', 10, 100, 0)];
    const items = [text('text', 95, 115, 'A.x .')];
    expect(texts(doclingPageLines(page(words), items, new Set(), []))).toEqual(['A.x .']);
  });

  it('keeps a bullet before its text on the same baseline', () => {
    const words = [word('•', 5, 100, 1), word('Aldosterone', 20, 100, 0)];
    const items = [text('list_item', 95, 115, '• Aldosterone')];
    expect(texts(doclingPageLines(page(words), items, new Set(), []))).toEqual(['• Aldosterone']);
  });
});

describe('the engine lines of a page: page order', () => {
  it('puts a header the engine lists last back at the top of the page', () => {
    const words = [word('Body', 10, 100, 1), word('January', 10, 5, 0)];
    const items = [text('text', 95, 115, 'Body'), text('page_header', 0, 20, 'January')];
    expect(texts(doclingPageLines(page(words), items, new Set(), []))).toEqual(['January', 'Body']);
  });

  it('moves a line the engine lists after one wholly below it in the same column', () => {
    const words = [word('A.x', 10, 100, 0), word('B.y', 10, 120, 1), word('C.z', 10, 140, 2)];
    const items = [
      text('text', 95, 110, 'A.x'),
      text('text', 135, 150, 'C.z'),
      text('text', 110, 145, 'B.y'),
    ];
    expect(texts(doclingPageLines(page(words), items, new Set(), []))).toEqual([
      'A.x',
      'B.y',
      'C.z',
    ]);
  });

  it('puts a page-top title the engine lists last back at the top', () => {
    const words = [word('Stem', 10, 100, 1), word('February', 250, 40, 0)];
    const items = [text('text', 95, 115, 'Stem'), text('section_header', 35, 55, 'February')];
    expect(texts(doclingPageLines(page(words), items, new Set(), []))).toEqual([
      'February',
      'Stem',
    ]);
  });
});

describe('the engine lines of a page: tables and loose words', () => {
  it('reads a table as one line per row with its cells in columns', () => {
    const table: DoclingItem = {
      kind: 'table',
      label: 'table',
      page: 1,
      box: { x0: 0, y0: 200, x1: 300, y1: 240 },
      rows: 2,
      cols: 2,
      cells: [
        { row: 0, col: 0, rowSpan: 1, colSpan: 1, text: 'Test', header: true, box: null },
        { row: 0, col: 1, rowSpan: 1, colSpan: 1, text: 'Result', header: true, box: null },
        { row: 1, col: 0, rowSpan: 1, colSpan: 1, text: 'Calcium', header: false, box: null },
        { row: 1, col: 1, rowSpan: 1, colSpan: 1, text: '9.4  mg/dL', header: false, box: null },
      ],
    };
    const words = [word('Calcium', 10, 220, 5), word('9.4', 150, 220, 6)];
    const lines = doclingPageLines(page(words), [table], new Set(), []);
    expect(texts(lines)).toEqual(['| Test | Result |', '| Calcium | 9.4 mg/dL |']);
  });

  it('keeps a native line whole in the block holding most of it', () => {
    const words = [
      word('would', 10, 100, 0),
      word('be', 50, 100, 0),
      word('.', 82, 112, 0),
      word('A.x', 10, 130, 1),
    ];
    const items = [text('text', 95, 111, 'would be'), text('list_item', 110, 145, '. A.x')];
    expect(texts(doclingPageLines(page(words), items, new Set(), []))).toEqual([
      'would be .',
      'A.x',
    ]);
  });
});

/** A table from rows of cell texts, the first row its header. */
const gridTable = (rows: string[][]): DoclingItem => ({
  kind: 'table',
  label: 'table',
  page: 1,
  box: { x0: 0, y0: 200, x1: 300, y1: 260 },
  rows: rows.length,
  cols: rows[0]?.length ?? 0,
  cells: rows.flatMap((cells, row) =>
    cells.map((body, col) => ({
      row,
      col,
      rowSpan: 1,
      colSpan: 1,
      text: body,
      header: row === 0,
      box: null,
    })),
  ),
});

describe('the engine lines of a page: option tables', () => {
  it('reads a table of lettered rows as options under their column names', () => {
    const table = gridTable([
      ['', 'TSH', 'T4'],
      ['A', 'High', 'Low'],
      ['B.', 'Low', 'Low'],
    ]);
    expect(texts(doclingPageLines(page([]), [table], new Set(), []))).toEqual([
      'A. TSH: High; T4: Low',
      'B. TSH: Low; T4: Low',
    ]);
  });

  it('reads a one-row table under its own header as one option, and a lab table as a table', () => {
    const one = gridTable([
      ['Choice', 'Glucose'],
      ['C', '88'],
    ]);
    const lab = gridTable([
      ['Test', 'Result'],
      ['Calcium', '9.4'],
    ]);
    expect(texts(doclingPageLines(page([]), [one, lab], new Set(), []))).toEqual([
      'C. Glucose: 88',
      '| Test | Result |',
      '| Calcium | 9.4 |',
    ]);
  });
});

describe('the engine lines of a page: words outside blocks', () => {
  it('keeps a word no block covers as its own line, in its place on the page', () => {
    const words = [word('Stem', 10, 100, 0), word('stray', 10, 300, 3), word('Tail', 10, 400, 4)];
    const items = [text('text', 95, 115, 'Stem'), text('text', 395, 415, 'Tail')];
    expect(texts(doclingPageLines(page(words), items, new Set(), []))).toEqual([
      'Stem',
      'stray',
      'Tail',
    ]);
  });

  it('keeps a device note as its own line, out of the block it is typed over', () => {
    const note = word('GH', 120, 100, 1);
    const printed = [word('Hypopituitarism', 10, 100, 0), note];
    const notes = [{ ...drafted(note), deviceNote: true }];
    const items = [text('text', 95, 115, 'Hypopituitarism GH')];
    const lines = doclingPageLines(page(printed), items, new Set(), [], notes);
    expect(texts(lines)).toEqual(['Hypopituitarism', 'GH']);
    expect(lines?.map((l) => l.deviceNote)).toEqual([false, true]);
  });

  it('uses the engine text when the page reading has no words there', () => {
    const lines = doclingPageLines(
      page([word('x', 10, 600, 9)]),
      [text('text', 10, 20, 'Only engine')],
      new Set(),
      [],
    );
    expect(texts(lines)).toEqual(['Only engine', 'x']);
  });

  it('leaves an empty, right-to-left or mixed Arabic page to the page reading', () => {
    const mixed = [
      word('Anaphylaxis', 10, 100, 0),
      word('Epinephrine', 10, 120, 1),
      word('علاج', 60, 100, 0),
    ];
    expect(doclingPageLines(page(mixed), [text('text', 95, 125, 'x')], new Set(), [])).toBeNull();
    expect(doclingPageLines(page([word('a', 1, 1, 0)]), [], new Set(), [])).toBeNull();
    const rtl = [word('ما', 10, 100, 0), word('العلاج', 50, 100, 0)];
    expect(
      doclingPageLines(page(rtl), [text('text', 95, 115, 'ما العلاج')], new Set(), []),
    ).toBeNull();
  });
});

describe('running headers', () => {
  const doc = (items: DoclingItem[]): DoclingDocument => ({ pages: [], items });
  const header = (body: string, onPage: number) => text('page_header', 0, 10, body, onPage);

  it('marks a header repeated on three pages as furniture and still keeps its line', () => {
    const running = runningTexts(doc([1, 2, 3].map((n) => header(`PREP 2022 page ${n}`, n))));
    expect(running.size).toBe(1);
    const lines = doclingPageLines(
      page([word('PREP', 10, 2, 0), word('Body', 10, 100, 1)], 2),
      [header('PREP 2022 page 2', 2), text('text', 95, 115, 'Body', 2)],
      running,
      [],
    );
    expect(texts(lines)).toEqual(['PREP', 'Body']);
    expect(lines?.map((l) => l.furniture ?? false)).toEqual([true, false]);
  });

  it('never treats an answer line as furniture, whatever its label or repetition', () => {
    const running = runningTexts(doc([1, 2, 3, 4].map((n) => header('Correct Answer : A', n))));
    expect(running.size).toBe(0);
  });

  it('needs three pages before a header counts as running', () => {
    expect(runningTexts(doc([header('Chapter note', 1), header('Chapter note', 2)])).size).toBe(0);
  });
});

describe('the text layer keeps its native lines', () => {
  it('numbers each word with its MuPDF line on the page', () => {
    const glyph = (c: string, x: number, y: number) =>
      `<font name="F"><char quad="${x} ${y} ${x + 5} ${y} ${x} ${y + 10} ${x + 5} ${y + 10}" c="${c}"/></font>`;
    const xml = `<page width="612" height="792"><line>${glyph('a', 10, 10)}</line><line>${glyph('b', 10, 30)}${glyph(' ', 15, 30)}${glyph('c', 20, 30)}</line></page>`;
    const [read] = parseStext(xml);
    expect(read?.words.map((w) => [w.text, w.nativeLine])).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 1],
    ]);
  });
});
