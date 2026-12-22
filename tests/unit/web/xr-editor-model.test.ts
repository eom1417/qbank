import { describe, expect, it } from 'vitest';
import type { QuestionResponse } from '../../../src/contracts/questions.js';
import {
  draftOf,
  editOf,
  isDirty,
  keyAfter,
  settledByFields,
} from '../../../src/web/capabilities/sources/xr/editor-model.js';
import { diffWords } from '../../../src/web/capabilities/sources/xr/diff-words.js';
import {
  categoriesOf,
  categoryOf,
  pageChecked,
  settledBy,
} from '../../../src/web/capabilities/sources/xr/reasons.js';
import { rolesOf, unavailable } from '../../../src/web/capabilities/sources/xr/operations.js';

const question = {
  id: 'q',
  version: 4,
  stem: 'Which is raised?',
  options: [
    { letter: 'A', label: 'A.', text: 'Sodium' },
    { letter: 'B', label: 'B.', text: 'Potassium' },
  ],
  answers: ['B'],
  explanation: null,
  reviewReasons: ['media_uncertain', 'key_conflict', 'reimport_differs', 'brand_new_code'],
} as unknown as QuestionResponse;

describe('the editor draft and its edit (S-18, BE-17, BE-18)', () => {
  it('sends only what changed, from the version it started from', () => {
    const draft = draftOf(question);
    expect(isDirty(question, draft)).toBe(false);
    expect(editOf(question, draft, [])).toEqual({ expectedVersion: 4 });
    const changed = { ...draft, stem: 'Which is low?', answer: 'A', explanation: '  ' };
    expect(editOf(question, changed, ['media_uncertain'])).toEqual({
      expectedVersion: 4,
      stem: 'Which is low?',
      answers: ['A'],
      resolveReasons: ['media_uncertain'],
    });
    const options = editOf(question, { ...draft, options: ['Sodium', 'Potassium', 'Calcium'] }, []);
    expect(options.options).toEqual([
      { letter: 'A', text: 'Sodium' },
      { letter: 'B', text: 'Potassium' },
      { letter: 'C', text: 'Calcium' },
    ]);
  });

  it('keeps the key on its option when another is removed', () => {
    expect(keyAfter('C', 0)).toBe('B');
    expect(keyAfter('A', 0)).toBeNull();
    expect(keyAfter('A', 2)).toBe('A');
    expect(keyAfter(null, 1)).toBeNull();
  });

  it('settles missing parts only when the fields are really filled', () => {
    expect(
      settledByFields({ stem: 's', options: ['a', ' '], answer: null, explanation: '' }),
    ).toEqual({
      'missing-answer': false,
      'missing-options': false,
    });
  });
});

describe('review reasons by kind (S-17)', () => {
  it('groups every code, never hiding one it does not know', () => {
    expect(categoryOf('brand_new_code')).toBe('other');
    expect(categoriesOf(question.reviewReasons)).toEqual([
      'answer-doubt',
      'missing-figure',
      'fidelity',
      'other',
    ]);
    expect(pageChecked(question.reviewReasons, 'missing-figure')).toEqual(['media_uncertain']);
    expect(pageChecked(question.reviewReasons, 'fidelity')).toEqual([]);
    expect(pageChecked(question.reviewReasons, 'answer-doubt')).toEqual([]);
    expect(settledBy('answer-doubt')).toBe('approve');
    expect(settledBy('duplicate')).toBe('elsewhere');
  });

  it('marks the words only one alike question has, strongly the ones that turn it', () => {
    const words = diffWords('All are true except one', 'All are true');
    expect(words.filter((w) => w.differs).map((w) => [w.text, w.strong])).toEqual([
      ['except', true],
      ['one', false],
    ]);
  });
});

describe('repair operations (BE-18)', () => {
  const source = { latestImport: { id: 'j', stage: 'completed' }, hasOriginal: true } as never;
  it('says why an operation cannot run', () => {
    expect(unavailable('recheck', { source, allows: () => false })).toBe('xr.imp.op.needsAi');
    expect(unavailable('recheck', { source, allows: () => true })).toBeNull();
    const only = { source, allows: (c: string) => c === 'classify' };
    expect(unavailable('reclassify', only)).toBeNull();
    expect(unavailable('enhance', only)).toBe('xr.imp.op.needsAi');
    expect(unavailable('retry', { source, allows: () => true })).toBe('xr.imp.op.noFailure');
    expect(unavailable('reread', { source: null, allows: () => true })).toBe('xr.imp.op.noSource');
  });

  it('reassembles with the editable units only', () => {
    const units = [
      { unitId: 'u1', role: 'stem', editable: true },
      { unitId: 'u2', role: 'filler', editable: false },
    ];
    expect(rolesOf(units)).toEqual([{ unitId: 'u1', role: 'stem' }]);
  });
});
