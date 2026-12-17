import { describe, expect, it } from 'vitest';
import {
  carryApproval,
  reasonsCarried,
  type Approved,
} from '../../../src/server/capabilities/questions/domain/approved-answer.js';
import type {
  ImportedQuestion,
  PictureMark,
} from '../../../src/server/capabilities/questions/domain/imported.js';

// A2 (A1 follow-ups): an approval passes only to the question the user approved: the same
// picture, the same type of question, and options whose words still mean the same thing.
const lettered = (texts: readonly string[]) =>
  texts.map((text, at) => {
    const letter = String.fromCharCode(65 + at);
    return { letter, label: letter, text };
  });
const ECG: PictureMark = { placement: 'question', width: 400, height: 300, sha256: 'ecg-1' };

const read = (over: Partial<ImportedQuestion> = {}): ImportedQuestion => ({
  ...{ number: 1, page: 1, kind: 'mcq', stem: 'What does the ECG show?', answer: null },
  ...{ answers: [], provenance: 'missing', evidence: null, multiSelect: false },
  ...{ explanation: null, reasons: ['no_answer'], caseText: null, pictures: [ECG] },
  options: lettered(['Atrial flutter', 'Atrial fibrillation', 'Sinus rhythm']),
  ...over,
});

const approvedOn = (fresh: ImportedQuestion, answers = ['B']): Approved => {
  const { stem, options, caseText, kind, multiSelect, pictures } = fresh;
  return {
    ...{ stem, options, caseText, kind, multiSelect, pictures, answers },
    ...{ reasons: [], fileAnswer: null, lastRead: null },
  };
};

describe('an approval and the question read again (A2)', () => {
  it('stays with the same picture, also one kept before fingerprints, by its size', () => {
    expect(carryApproval(approvedOn(read()), read()).kind).toBe('kept');
    const legacy = approvedOn(read({ pictures: [{ ...ECG, sha256: null }] }));
    expect(carryApproval(legacy, read()).kind).toBe('kept');
  });

  it('does not pass when the picture or table changed, was added or is gone', () => {
    const approved = approvedOn(read());
    for (const pictures of [[{ ...ECG, sha256: 'ecg-2' }], [], [ECG, { ...ECG, sha256: 't' }]])
      expect(carryApproval(approved, read({ pictures })).kind).toBe('changed');
    const legacy = approvedOn(read({ pictures: [{ ...ECG, sha256: null }] }));
    expect(carryApproval(legacy, read({ pictures: [{ ...ECG, width: 401 }] })).kind).toBe(
      'changed',
    );
    const moved = [{ ...ECG, placement: 'explanation' }];
    expect(carryApproval(approved, read({ pictures: moved })).kind).toBe('changed');
  });

  it('does not pass when the question became open, or multiple-select', () => {
    const approved = approvedOn(read());
    expect(carryApproval(approved, read({ kind: 'essay' })).kind).toBe('changed');
    expect(carryApproval(approved, read({ multiSelect: true })).kind).toBe('changed');
  });

  it('does not move to options that name other options by letter or place', () => {
    const pointing = ['Aspirin', 'Heparin', 'Both A and B', 'All of the above'];
    const approved = approvedOn(read({ options: lettered(pointing) }), ['C']);
    const reordered = read({ options: lettered([...pointing].reverse()) });
    expect(carryApproval(approved, reordered).kind).toBe('changed');
    const arabic = ['أسبرين', 'هيبارين', 'جميع ما سبق'];
    const approvedAr = approvedOn(read({ options: lettered(arabic) }), ['C']);
    const movedAr = read({
      options: lettered([arabic[2] ?? '', arabic[0] ?? '', arabic[1] ?? '']),
    });
    expect(carryApproval(approvedAr, movedAr).kind).toBe('changed');
  });
});

describe('an approval and options read again (A2)', () => {
  it('does not move between options with the same words, nor keep a misread number', () => {
    const twice = ['5 mg', '10 mg', '5 mg'];
    const approved = approvedOn(read({ options: lettered(twice) }), ['C']);
    const reordered = read({ options: lettered(['10 mg', '5 mg', '5 mg']) });
    expect(carryApproval(approved, reordered).kind).toBe('changed');
    const dose = approvedOn(read({ stem: 'Give 5 mg of what?' }));
    expect(carryApproval(dose, read({ stem: 'Give 50 mg of what?' })).kind).toBe('changed');
  });

  it('still moves with plain options in another order', () => {
    const approved = approvedOn(read());
    const reordered = read({
      options: lettered(['Sinus rhythm', 'Atrial fibrillation', 'Atrial flutter']),
    });
    expect(carryApproval(approved, reordered)).toMatchObject({ kind: 'moved', answers: ['B'] });
  });
});

describe('an approval and a file that contradicts itself (A2)', () => {
  it('keeps a new conflict between the printed key and the pen mark open beside it', () => {
    const fresh = read({
      answers: ['A'],
      answer: 'A',
      provenance: 'source',
      reasons: ['answer_conflict'],
    });
    const approved = approvedOn(read());
    expect(carryApproval(approved, fresh).kind).toBe('kept');
    expect(reasonsCarried(approved, fresh)).toEqual(['answer_conflict', 'ai_disagrees']);
    const known = { ...approved, lastRead: { ...approved, reasons: ['answer_conflict'] } };
    expect(reasonsCarried(known, fresh)).toEqual(['ai_disagrees']);
  });
});
