import { describe, expect, it } from 'vitest';
import type { Raster } from '../../../src/server/capabilities/sources/domain/answer-marks.js';
import { defectsOf } from '../../../src/server/capabilities/sources/domain/defects.js';
import type { PageText, PageWord } from '../../../src/server/capabilities/sources/domain/page.js';
import { questionsFromPages } from '../../../src/server/capabilities/sources/use-cases/extract-questions.js';

// M51: options printed as one-row tables under a repeated column header. Synthetic words with
// boxes only (never a book's text): multi-line header cells, four options.
const blank: Raster = {
  width: 600,
  height: 800,
  scale: 1,
  pixels: new Uint8Array(600 * 800).fill(255),
};

const CHAR = 5.5;
const HEIGHT = 16;

/** Words of `text` from `x`, one space apart, on the row whose top is `y`. */
function run(text: string, x: number, y: number): PageWord[] {
  let at = x;
  return text.split(' ').map((word) => {
    const box = { x0: at, y0: y, x1: at + word.length * CHAR, y1: y + HEIGHT };
    at = box.x1 + 3;
    return { text: word, box, font: 'Calibri' };
  });
}

/** Column starts; each header cell is its rows of text, top to bottom. */
const COLUMNS = [80, 225, 370, 465];
const HEADER = [
  ['Alpha-binding', 'factor (AF)'],
  ['Beta-binding', 'level (BL)'],
  ['Gamma', '(GM)'],
  ['Delta'],
];
const ROWS = [
  ['Low', 'High', 'Normal', 'No change'],
  ['High', 'High', 'Normal', 'High'],
  ['High', 'High', 'High', 'No change'],
  ['High', 'High', 'High', 'High'],
];

/** Full-width text above and below the table, as a book page runs (one column). */
const CASE = [
  'A child presents with fatigue, poor appetite and low blood pressure after a short illness.',
  'She was started on a new daily treatment ten days ago and has slept far more since then.',
  'Her parents brought her in after she fainted at home; her blood sugar and salt were low.',
  'Of the following, the MOST likely pattern of markers at the start of the treatment is',
];
const EXPLANATION = [
  'Alpha falls first in this state, so the other markers rise or stay level while it is low.',
  'The treatment raises the need for the falling marker, which explains the fainting spell.',
];

interface Shape {
  /** Vertical step between a header cell's rows: small enough and the reader merges them. */
  rowStep: number;
  /** Shift of the value cells from their header's column: misaligned columns. */
  shift?: (column: number) => number;
  /** The header printed before every option, or only once above the first. */
  repeated?: boolean;
  /** The options' letters printed bare in a column of their own, under this name. */
  labelColumn?: string;
  /** The first header cell is wider than its values and ends just before the next column. */
  wide?: boolean;
}

/** The word that widens the first header cell, ending 3pt before the second column. */
const WIDE = 'mg/unit';

function tablePage(shape: Shape): PageText {
  const { rowStep, shift = () => 0, repeated = true, labelColumn, wide } = shape;
  const words: PageWord[] = run('Question: 1', 36, 40);
  let y = 60;
  for (const line of CASE) {
    words.push(...run(line, 36, y));
    y += HEIGHT + 2;
  }
  y += 20;
  ROWS.forEach((row, index) => {
    if (repeated || index === 0) {
      if (labelColumn) words.push(...run(labelColumn, 39, y));
      if (wide) words.push(...run(WIDE, (COLUMNS[1] ?? 0) - 3 - WIDE.length * CHAR, y + rowStep));
      HEADER.forEach((cell, column) =>
        cell.forEach((text, line) =>
          words.push(...run(text, COLUMNS[column] ?? 0, y + line * rowStep)),
        ),
      );
      y += rowStep * 2 + HEIGHT + 4;
    }
    words.push(...run(`${'ABCD'[index]}${labelColumn ? '' : '.'}`, 39, y));
    row.forEach((text, column) =>
      words.push(...run(text, (COLUMNS[column] ?? 0) + shift(column), y)),
    );
    y += HEIGHT + 24;
  });
  words.push(...run('Correct Answer: A', 36, y));
  EXPLANATION.forEach((line, row) => words.push(...run(line, 36, y + 20 + row * (HEIGHT + 2))));
  return { page: 1, width: 600, height: 800, visual: true, words };
}

const read = async (shape: Shape) => {
  const [question] = await questionsFromPages('book.pdf', [tablePage(shape)], async () => blank);
  if (!question) throw new Error('no question read');
  return question;
};

const expected = [
  'Alpha-binding factor (AF): Low; Beta-binding level (BL): High; Gamma (GM): Normal; Delta: No change',
  'Alpha-binding factor (AF): High; Beta-binding level (BL): High; Gamma (GM): Normal; Delta: High',
  'Alpha-binding factor (AF): High; Beta-binding level (BL): High; Gamma (GM): High; Delta: No change',
  'Alpha-binding factor (AF): High; Beta-binding level (BL): High; Gamma (GM): High; Delta: High',
];

describe('options printed as table rows under a column header (M51)', () => {
  it.each([
    ['merged into one reading line', { rowStep: 7 }],
    ['read as separate lines', { rowStep: 18 }],
    ['printed once above the first option', { rowStep: 18, repeated: false }],
    ['over the letters too (a "Key" column)', { rowStep: 7, labelColumn: 'Key' }],
  ])('pairs each value with its column header when the header is %s', async (_, shape) => {
    const question = await read(shape);
    expect(question.stem).toBe(CASE.join(' '));
    expect(question.options.map((option) => option.text)).toEqual(expected);
    expect(question.answer).toBe('A');
    expect(defectsOf(question)).toEqual([]);
  });

  it('takes a header cell wider than its values, up to the next column', async () => {
    const question = await read({ rowStep: 7, wide: true });
    expect(question.options[0]?.text).toBe(
      `Alpha-binding factor (AF) ${WIDE}: Low; Beta-binding level (BL): High; Gamma (GM): Normal; Delta: No change`,
    );
  });

  it('keeps holding the question when the columns do not line up', async () => {
    const question = await read({ rowStep: 7, shift: (column) => column * 40 });
    expect(question.options.map((option) => option.text)).toEqual(ROWS.map((row) => row.join(' ')));
    expect(defectsOf(question)).toContain('malformed_options');
  });
});
