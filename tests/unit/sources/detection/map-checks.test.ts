import { describe, expect, it } from 'vitest';
import { chapterChecks } from '../../../../src/server/capabilities/sources/detection/checks/map-checks.js';
import { numberingCheck } from '../../../../src/server/capabilities/sources/detection/checks/file-checks.js';
import type {
  DraftQuestion,
  FileLines,
} from '../../../../src/server/capabilities/sources/detection/contract.js';
import { newDraft } from '../../../../src/server/capabilities/sources/detection/link/assemble.js';
import type { GuideAt } from '../../../../src/server/capabilities/sources/domain/document-map/guide.js';

// DEC-54 §8: in a settled chapter an intentional gap in the printed numbers holds nothing; a
// number the next question does not follow on from is a misread and keeps holding.

const file = { lines: [{ page: 1 }, { page: 1 }, { page: 1 }, { page: 1 }], pages: [{ page: 1 }] };
const settled: GuideAt = () =>
  ({ kind: 'questions', pattern: {}, chapter: 1, answersFor: null }) as ReturnType<GuideAt>;

const drafts = (numbers: number[]): DraftQuestion[] =>
  numbers.map((number, line) => ({
    ...newDraft(number, line),
    options: [{ letter: 'A', lines: [line] }],
  })) as DraftQuestion[];

const holding = (numbers: number[]) => {
  const questions = drafts(numbers);
  const doubts = chapterChecks(
    file as unknown as FileLines,
    [],
    questions,
    settled,
    numberingCheck(questions),
  );
  return doubts.filter((d) => !d.harmless).map((d) => questions[d.question ?? -1]?.number);
};

describe('numbering in a settled chapter', () => {
  it('holds nothing for a gap the numbers go on from', () => {
    expect(holding([1, 2, 5, 6])).toEqual([]);
    expect(holding([1, 2, 5])).toEqual([]);
  });

  it('keeps holding a misread number the next question does not follow on from', () => {
    expect(holding([8, 9, 383, 10])).toContain(383);
  });
});
