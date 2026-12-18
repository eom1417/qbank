import { describe, expect, it } from 'vitest';
import type {
  CheckId,
  DraftQuestion,
  FileLines,
  LineRole,
} from '../../../../src/server/capabilities/sources/detection/contract.js';
import { runChecks } from '../../../../src/server/capabilities/sources/detection/checks/run-checks.js';
import { classifyLines } from '../../../../src/server/capabilities/sources/detection/roles/classify-lines.js';
import {
  assemble,
  newDraft,
} from '../../../../src/server/capabilities/sources/detection/link/assemble.js';
import { toDetectedQuestions } from '../../../../src/server/capabilities/sources/detection/link/to-detected.js';
import { asDetectionIssues } from '../../../../src/server/capabilities/sources/use-cases/detection-output.js';
import { at, fileOf } from '../../../support/detection-lines.js';

// A1: what must never pass quietly: words nobody read, a printed answer no question holds, and
// an explanation's numbered list read as the next question.

const page = (texts: string[]): FileLines => ({
  ...fileOf(texts.map((text, index) => at(text, 20 + index * 14))),
  units: { pages: [] } as never,
});

const READ_ALL = ['1. Which is it?', 'A. one', 'B. two', 'Answer: A', '2. Next?', 'A. x', 'B. y'];

const found = (file: FileLines, check: CheckId, roles: LineRole[] = classifyLines(file)) => {
  const questions = assemble(file, roles);
  const doubts = runChecks(file, roles, questions);
  return { questions, roles, doubts, ours: doubts.filter((d) => d.check === check) };
};

const unit = (ocr: Record<string, unknown>, top: number) => ({
  id: 'p1-u9',
  page: 1,
  box: { x0: 0, y0: top, x1: 50, y1: top + 20 },
  kind: 'image',
  text: '',
  ocr: { words: 0, confidence: 0, ...ocr },
});
const withPicture = (ocr: Record<string, unknown>, top: number): FileLines => {
  const file = page(READ_ALL);
  return { ...file, units: { pages: [{ units: [unit(ocr, top)] }] } } as unknown as FileLines;
};

describe('words OCR could not read (A1)', () => {
  it('holds the question a failed picture follows, and says the page', () => {
    const file = withPicture({ unreadable: true }, 70);
    const { questions, roles, doubts, ours } = found(file, 'incomplete_read');
    expect(ours).toMatchObject([{ question: 0, pages: [1], lines: [] }]);
    const detection = { file, roles, questions, doubts, corrections: new Map() };
    expect(toDetectedQuestions(detection)[0]?.reviewReasons).toContain('detection_doubt');
    const issue = asDetectionIssues(detection).find((one) => one.check === 'incomplete_read');
    expect(issue).toMatchObject({ question: 1, pages: [1], lines: [] });
    expect(issue?.detail).toContain('could not be read');
  });

  it('says a picture read only in part, and nothing about one read whole', () => {
    expect(found(withPicture({ reduced: true }, 70), 'incomplete_read').ours[0]?.detail).toContain(
      'partly read',
    );
    expect(found(withPicture({ words: 5 }, 70), 'incomplete_read').ours).toEqual([]);
  });

  it('says a page that was not read even before any question', () => {
    const file = page(READ_ALL);
    const lost = { page: 0, width: 100, height: 100, words: [], ocrGap: 'failed' as const };
    const gap = { ...file, pages: [lost, ...file.pages] };
    expect(found(gap, 'incomplete_read').ours).toMatchObject([{ question: null, pages: [0] }]);
  });
});

describe('a printed answer no question holds (A1)', () => {
  it('is said with its line, without holding the questions around it', () => {
    const file = page([...READ_ALL.slice(0, 4), 'Explanation: because.', 'Answer: B']);
    expect(found(file, 'answer_unowned').ours).toMatchObject([{ question: null, lines: [5] }]);
    expect(found(page(READ_ALL), 'answer_unowned').ours).toEqual([]);
  });
});

describe('a list of the explanation read as the next question (A1)', () => {
  const LIST = ['Explanation: ask these:', '1. Is it wanted?', '2. Is it possible?'];
  const question = (over: Partial<DraftQuestion>): DraftQuestion => ({
    ...newDraft(7, 0),
    ...over,
  });
  const listed = (first: Partial<DraftQuestion>, label: string) => {
    const file = page(['7. What?', ...LIST, label, 'A child is seen.']);
    const questions = [
      question({ explanation: [1, 2, 3], ...first }),
      question({ number: 3, labelLine: 4, stem: [5] }),
    ];
    return runChecks(file, [], questions).filter((d) => d.check === 'list_into_question');
  };

  it('holds both questions', () => {
    expect(listed({}, '3. Does it last?').map((d) => d.question)).toEqual([0, 1]);
    expect(listed({ number: 2, numberInferred: true }, '3. Does it last?')).toHaveLength(2);
  });

  it('leaves the file’s own numbering and other labels alone', () => {
    expect(listed({ number: 2 }, '3. Next question?')).toEqual([]);
    expect(listed({}, 'Question 3: next?')).toEqual([]);
    expect(listed({}, '8. Next question?')).toEqual([]);
  });
});

describe('a number the file never printed (A1)', () => {
  it('is said but does not hold the question', () => {
    const file = page(['Which colour is it?', 'A. red', 'B. blue', 'Answer: A']);
    const { questions, roles, doubts, ours } = found(file, 'number');
    expect(ours).toHaveLength(1);
    const [read] = toDetectedQuestions({ file, roles, questions, doubts, corrections: new Map() });
    expect(read?.reviewReasons).not.toContain('detection_doubt');
  });
});
