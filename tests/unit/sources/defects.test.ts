import { describe, expect, it } from 'vitest';
import {
  defectsOf,
  expectsOptions,
} from '../../../src/server/capabilities/sources/domain/defects.js';

// M41: the structural checks every import and re-check runs, by general rules only.
const mcq = (options: string[], stem = 'Which drug is first line?') => ({
  kind: 'mcq' as const,
  stem,
  options: options.map((text) => ({ text })),
});
const paragraph = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');

describe('options that cannot be shown as they are', () => {
  it("holds an option the book's explanation leaked into", () => {
    expect(defectsOf(mcq(['Metformin', 'Insulin', 'Sulfonylurea', `Diet ${paragraph}`]))).toEqual([
      'malformed_options',
    ]);
  });

  it('holds an option that carries the answer or the explanation', () => {
    const claim = 'Diet The correct answer is C';
    expect(defectsOf(mcq(['Metformin', 'Insulin', claim]))).toContain('malformed_options');
    const why = 'Explanation: metformin is first line';
    expect(defectsOf(mcq(['Metformin', 'Insulin', why]))).toContain('malformed_options');
  });

  it('holds the rows of a table whose headers were lost', () => {
    const rows = [
      'Decreased Increased Normal No change',
      'Increased Increased Normal Increased',
      'Increased Increased Increased No change',
      'Increased Increased Increased Increased',
    ];
    expect(defectsOf(mcq(rows))).toEqual(['malformed_options']);
  });

  it('leaves real options alone: combinations, long but even options, short terms', () => {
    expect(defectsOf(mcq(['I and II', 'II and III', 'I and III', 'I, II and III']))).toEqual([]);
    const even = Array.from({ length: 4 }, (_, i) => `${paragraph} ${i}`);
    expect(defectsOf(mcq(even))).toEqual([]);
    expect(defectsOf(mcq(['Increased', 'Decreased', 'Normal', 'No change']))).toEqual([]);
  });
});

describe('a question without options', () => {
  const open = (stem: string, extra: Partial<{ answers: string[]; explanation: string }> = {}) => ({
    kind: 'essay' as const,
    stem,
    options: [],
    ...extra,
  });

  it('is a multiple choice that lost its options when it asks to choose', () => {
    const lost = open('A 4-year-old girl… Of the following, the MOST likely diagnosis is');
    expect(expectsOptions(lost)).toBe(true);
    expect(defectsOf(lost)).toEqual(['too_few_options']);
  });

  it('is one when its options were read into its explanation or it has a lettered answer', () => {
    const inText = open('Which pathway?', { explanation: 'A.BRAF B.RAS C.MYC D.WNT' });
    expect(expectsOptions(inText)).toBe(true);
    expect(expectsOptions(open('Name the vitamin.', { answers: ['B'] }))).toBe(true);
  });

  it('stays an open question when nothing says it had options', () => {
    const essay = open('Describe the management of diabetic ketoacidosis in children.');
    expect(expectsOptions(essay)).toBe(false);
    expect(defectsOf(essay)).toEqual([]);
  });
});

describe('an option that is a plain word (M41)', () => {
  it('keeps the word "Key" as an option, and flags a key heading on a later line', () => {
    const plain = {
      kind: 'mcq' as const,
      stem: 'Which?',
      options: [{ text: 'The real answer' }, { text: 'Key' }],
    };
    expect(defectsOf(plain)).toEqual([]);
    const glued = { ...plain, options: [{ text: 'Liver' }, { text: 'Kidney\nAnswer key' }] };
    expect(defectsOf(glued)).toEqual(['malformed_options']);
  });
});
