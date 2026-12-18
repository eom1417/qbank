import { describe, expect, it } from 'vitest';
import { printedInText } from '../../../../src/server/capabilities/sources/domain/triage/printed-answer.js';

const improved = (printed: string | null) => ({
  stem: 'Which drug?',
  options: ['Aspirin', 'Heparin', 'Warfarin'].map((text, at) => {
    const letter = String.fromCharCode(65 + at);
    return { letter, label: letter, text };
  }),
  moved: new Map<string, string>(),
  added: new Set<string>(),
  printed,
});
const text = 'Which drug? a) Aspirin b) Heparin c) Warfarin\nThe correct answer is B';

describe("an answer the organizer says the question's text gives (DEC-33, A1)", () => {
  it('is the file’s when the rules read the same letter for the same option', () => {
    expect(printedInText(improved('B'), [text])).toBe(true);
    expect(printedInText(improved('B'), ['Which drug?', text])).toBe(true);
  });

  it.each([
    ['the text names another option', 'C', text],
    ['the text names no answer', 'B', 'Which drug? a) Aspirin b) Heparin c) Warfarin'],
    ['the letter labels other words', 'B', 'a) Aspirin b) Insulin\nThe correct answer is B'],
    ['the options are nowhere in the text', 'B', 'The correct answer is B'],
    ['the organizer named none', null, text],
  ])('is only the AI’s when %s', (_, printed, words) => {
    expect(printedInText(improved(printed), [words, null])).toBe(false);
  });
});
