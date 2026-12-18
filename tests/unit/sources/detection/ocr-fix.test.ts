import { describe, expect, it } from 'vitest';
import { isSpellingFix } from '../../../../src/server/capabilities/sources/detection/assist/closeness.js';

// A2: an OCR fix may mend a misread word, never what the question says about a dose or a "not".
describe('an OCR spelling fix', () => {
  it.each([
    ['Wh1ch synthet1c drug is first?', 'Which synthetic drug is first?'],
    ['Give 5 mg of rnorphine', 'Give 5 mg of morphine'],
    ['The patlent is NOT septic', 'The patient is NOT septic'],
    ['A. lnsulin 10 units.', 'A. Insulin 10 units.'],
    ['Serum K+ 1s 6.5 mmol/L in hyperka1aemia', 'Serum K+ is 6.5 mmol/L in hyperkalaemia'],
  ])('mends misread letters: %s', (read, fixed) => {
    expect(isSpellingFix(read, fixed)).toBe(true);
  });

  it.each([
    ['a number', 'Give 5 mg of morphine', 'Give 6 mg of morphine'],
    ['a decimal', 'Potassium 2.5 mmol', 'Potassium 25 mmol'],
    ['a unit', 'Give 5 mg of morphine', 'Give 5 mcg of morphine'],
    ['a negation', 'The patient is not septic', 'The patient is now septic'],
    ['an added negation', 'Which drug is given', 'Which drug is not given'],
    ['a number ending a sentence', 'The dose is 5.', 'The dose is 6.'],
    ['a range', 'pH 7.35-7.45', 'pH 7.25-7.45'],
    ['a unit with a slash', 'Hb 10 g/dL', 'Hb 10 mg/dL'],
    ['an ion sign', 'Na+ 130', 'Na- 130'],
    ['an inequality', 'Potassium > 5 mmol', 'Potassium < 5 mmol'],
    ['an option letter', 'A. Insulin', 'B. Insulin'],
    ['a bracketed option letter', '(c) Saline', '(e) Saline'],
    ['a dose ratio', 'Adrenaline 1:1000', 'Adrenaline 1:10000'],
  ])('never changes %s', (_, read, fixed) => {
    expect(isSpellingFix(read, fixed)).toBe(false);
  });
});
