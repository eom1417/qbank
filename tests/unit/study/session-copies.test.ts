import { describe, expect, it } from 'vitest';
import type { PoolQuestion } from '../../../src/server/capabilities/questions/index.js';
import {
  exactKey,
  sameAnsweredKey,
} from '../../../src/server/capabilities/questions/domain/similarity.js';
import {
  candidatesFor,
  mixGroups,
} from '../../../src/server/capabilities/study/domain/selection.js';

const OPTIONS = [
  { letter: 'A', label: 'A.', text: 'Furosemide' },
  { letter: 'B', label: 'B.', text: 'Spironolactone' },
];
const NO_PICTURES = { question: [], options: {}, explanation: [], case: null };

/** The same printed text each time; only the key, a picture or a case differs (M42 review B). */
function copy(id: string, answer: string, picturesOrCase = false): PoolQuestion {
  const text = { id, stem: 'First drug for ascites?', options: OPTIONS };
  return {
    ...text,
    bankId: 'bank',
    chapterId: null,
    topicId: null,
    answers: [answer],
    multiSelect: false,
    explanation: null,
    version: 1,
    pictureIds: [],
    placed: picturesOrCase ? { ...NO_PICTURES, question: ['p1'] } : NO_PICTURES,
    exactKey: exactKey(text),
    sameAs: sameAnsweredKey({ ...text, answers: [answer] }, picturesOrCase),
    provenance: { source: 'Book', year: null, page: 1, number: 1 },
  };
}

const NOW = new Date('2026-12-17T00:00:00Z');
const pool = [copy('keyB', 'B'), copy('keyA', 'A'), copy('picture', 'B', true), copy('sameB', 'B')];

describe('one session never asks the same question twice, and never merges different ones', () => {
  it('keeps the same text with another key, or with a picture or case, and drops an exact copy', () => {
    const ids = candidatesFor('random', pool, new Map(), NOW).map((q) => q.id);
    expect(ids).toEqual(['keyB', 'keyA', 'picture']);
  });

  it('sorts the Smart Mix the same way', () => {
    expect(mixGroups(pool, new Map(), NOW).new.map((q) => q.id)).toEqual([
      'keyB',
      'keyA',
      'picture',
    ]);
  });
});
