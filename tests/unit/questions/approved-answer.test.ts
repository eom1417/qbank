import { describe, expect, it } from 'vitest';
import {
  carryApproval,
  newlyDisputed,
  reasonsCarried,
  reasonsRead,
  type Approved,
} from '../../../src/server/capabilities/questions/domain/approved-answer.js';
import type { ImportedQuestion } from '../../../src/server/capabilities/questions/domain/imported.js';

// A1 (DEC-33): an answer the user approved is kept by what it says, never by its letter.
const DRUGS = ['Aspirin', 'Heparin', 'Warfarin'];
const lettered = (texts: readonly string[]) =>
  texts.map((text, at) => {
    const letter = String.fromCharCode(65 + at);
    return { letter, label: letter, text };
  });

const read = (over: Partial<ImportedQuestion> = {}): ImportedQuestion => ({
  number: 1,
  page: 1,
  kind: 'mcq',
  stem: 'Which drug comes first?',
  options: lettered(DRUGS),
  answer: null,
  answers: [],
  provenance: 'missing',
  evidence: null,
  multiSelect: false,
  explanation: null,
  reasons: ['no_answer'],
  caseText: null,
  ...over,
});

const approved = (over: Partial<Approved> = {}): Approved => {
  const { stem, options } = read();
  const words = { stem, options, caseText: null };
  return {
    ...words,
    answers: ['B'],
    reasons: [],
    fileAnswer: null,
    lastRead: { ...words, answers: [], reasons: ['no_answer'] },
    ...over,
  };
};

describe('what becomes of an approved answer when the file is read again', () => {
  it('stays when the file reads as before, also under the text the AI had polished', () => {
    expect(carryApproval(approved(), read())).toEqual({ kind: 'kept' });
    const polished = approved({ stem: 'Which drug should be given first?' });
    expect(carryApproval(polished, read())).toEqual({ kind: 'kept' });
  });

  it('follows its words when the options only changed their order', () => {
    const moved = read({ options: lettered(['Heparin', 'Warfarin', 'Aspirin']) });
    expect(carryApproval(approved(), moved)).toMatchObject({ kind: 'moved', answers: ['A'] });
  });

  it.each([
    ['the stem', read({ stem: 'Which drug is contraindicated?' })],
    ['the right option', read({ options: lettered(['Aspirin', 'Insulin', 'Warfarin']) })],
    ['a wrong option', read({ options: lettered(['Insulin', 'Heparin', 'Warfarin']) })],
    ['the number of options', read({ options: lettered([...DRUGS, 'Insulin']) })],
    ['the shared case', read({ caseText: 'A woman who is pregnant.' })],
    ['a dose', read({ stem: 'Which drug comes first? 5 mg' })],
  ])('does not pass on when %s changed', (_, fresh) => {
    expect(carryApproval(approved(), fresh)).toEqual({ kind: 'changed' });
  });

  it('does not follow words that two options share', () => {
    const twice = approved({ options: lettered(['Heparin', 'Heparin', 'Warfarin']) });
    const fresh = read({ options: lettered(['Warfarin', 'Heparin', 'Heparin']) });
    expect(carryApproval({ ...twice, lastRead: null }, fresh)).toEqual({ kind: 'changed' });
  });
});

describe('an approved answer the file now disputes', () => {
  const printed = (letter: string) =>
    read({ answers: [letter], provenance: 'source', reasons: [] });

  it('is flagged once, and not when the user was already shown the file’s answer', () => {
    expect(newlyDisputed(approved(), printed('C'))).toBe(true);
    expect(reasonsCarried(approved(), printed('C'))).toEqual(['ai_disagrees']);
    expect(newlyDisputed(approved({ fileAnswer: 'C' }), printed('C'))).toBe(false);
    expect(newlyDisputed(approved(), printed('B'))).toBe(false);
  });

  it('keeps an open dispute, and adds a new contradiction or a missing picture', () => {
    const open = approved({ reasons: ['ai_disagrees'] });
    expect(reasonsCarried(open, read())).toEqual(['ai_disagrees']);
    expect(reasonsRead(open, read())).toEqual(['ai_disagrees']);
    const worse = read({ reasons: ['no_answer', 'key_conflict', 'media_not_kept'] });
    expect(reasonsCarried(approved(), worse)).toEqual(['key_conflict', 'media_not_kept']);
  });

  it('is not held again for what its last reading already said', () => {
    const { stem, options } = read();
    const lastRead = { stem, options, answers: [], reasons: ['no_answer', 'ocr_page'] };
    expect(reasonsCarried(approved({ lastRead }), read({ reasons: ['ocr_page'] }))).toEqual([]);
  });
});
