import { describe, expect, it } from 'vitest';
import { isSpellingFix } from '../../../../src/server/capabilities/sources/detection/assist/closeness.js';

// A2: an OCR fix may mend a misread word, never what the question says about a dose or a "not".
describe('an OCR spelling fix', () => {
  it.each([
    ['Wh1ch synthet1c drug is first?', 'Which synthetic drug is first?'],
    ['Give 5 mg of rnorphine', 'Give 5 mg of morphine'],
    ['The patlent is NOT septic', 'The patient is NOT septic'],
  ])('mends misread letters: %s', (read, fixed) => {
    expect(isSpellingFix(read, fixed)).toBe(true);
  });

  it.each([
    ['a number', 'Give 5 mg of morphine', 'Give 6 mg of morphine'],
    ['a decimal', 'Potassium 2.5 mmol', 'Potassium 25 mmol'],
    ['a unit', 'Give 5 mg of morphine', 'Give 5 mcg of morphine'],
    ['a negation', 'The patient is not septic', 'The patient is now septic'],
    ['an added negation', 'Which drug is given', 'Which drug is not given'],
  ])('never changes %s', (_, read, fixed) => {
    expect(isSpellingFix(read, fixed)).toBe(false);
  });
});
