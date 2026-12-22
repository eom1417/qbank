import { describe, expect, it } from 'vitest';
import {
  layoutField,
  spanToDisplay,
  spanToRaw,
} from '../../../src/web/capabilities/study/engine/fields.js';

const text = 'First line.\n\n  Second line here.\n|A|B|\n|---|---|\n|1|22|';

describe('laying out stored text for the workspace', () => {
  it('keeps paragraphs and tables as the stored text has them', () => {
    expect(layoutField(text).blocks).toEqual([
      { kind: 'p', text: 'First line.' },
      { kind: 'p', text: 'Second line here.' },
      { kind: 'table', head: ['A', 'B'], rows: [['1', '22']], numeric: [] },
    ]);
  });

  it('leaves framed lines as text inside an option', () => {
    expect(layoutField('|x|\n|y|', { tables: false }).blocks).toEqual([
      { kind: 'p', text: '|x|' },
      { kind: 'p', text: '|y|' },
    ]);
  });
});

describe('offsets between the stored text and what is shown', () => {
  const layout = layoutField(text);
  // Shown text: "First line." + "Second line here." + "A" + "B" + "1" + "22"
  it('maps a span inside one paragraph both ways', () => {
    const raw = { start: text.indexOf('Second'), end: text.indexOf(' line here') };
    const shown = spanToDisplay(layout, raw);
    expect(shown).toEqual({ start: 11, end: 17 });
    expect(spanToRaw(layout, { start: 11, end: 17 })).toEqual(raw);
  });

  it('maps a span across a line break and into a table cell', () => {
    const shown = { start: 6, end: 30 };
    const raw = spanToRaw(layout, shown) ?? { start: -1, end: -1 };
    expect(text.slice(raw.start, raw.end)).toContain('line.');
    expect(spanToDisplay(layout, raw)).toEqual(shown);
  });

  it('snaps raw edges that fall on hidden characters to the shown text', () => {
    const between = { start: text.indexOf('\n'), end: text.indexOf('Second') + 3 };
    expect(spanToDisplay(layout, between)).toEqual({ start: 11, end: 14 });
  });

  it('says nothing for a span outside every shown piece', () => {
    expect(spanToDisplay(layout, { start: 11, end: 13 })).toBeNull();
  });

  it('starts an option past its repeated letter', () => {
    const option = layoutField('A. Aspirin', { from: 3, tables: false });
    expect(option.blocks).toEqual([{ kind: 'p', text: 'Aspirin' }]);
    expect(spanToRaw(option, { start: 0, end: 3 })).toEqual({ start: 3, end: 6 });
  });
});
