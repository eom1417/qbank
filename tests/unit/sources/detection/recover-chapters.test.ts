import { describe, expect, it } from 'vitest';
import type { DetectResult } from '../../../../src/server/capabilities/sources/detection/detect.js';
import type { Doubt } from '../../../../src/server/capabilities/sources/detection/contract.js';
import { withRecovery } from '../../../../src/server/capabilities/sources/detection/recover-chapters.js';

// DEC-54 §6: a short chapter is read once more with its pictures read; the second reading is
// kept only when it reads more and doubts no more. Never a third reading.

const short: Doubt = {
  check: 'expected_question',
  question: null,
  lines: [9],
  pages: [3, 4],
  detail: 'Chapter 1 prints 3 answers for 2 questions.',
};

const result = (questions: number, doubts: Doubt[]): DetectResult =>
  ({
    detection: { doubts },
    questions: Array.from({ length: questions }, () => ({})),
    usage: [],
    stopped: null,
  }) as unknown as DetectResult;

/** A reader that answers each call in turn and records which pictures it was told to read. */
function reader(...answers: DetectResult[]) {
  const calls: number[][] = [];
  const read = async (alsoRead: ReadonlySet<number>) => {
    calls.push([...alsoRead]);
    return answers[calls.length - 1] as DetectResult;
  };
  return { read, calls };
}

const figuresKept = (page: number) => page !== 3 && page !== 4;

describe('bounded recovery of a short chapter', () => {
  it('reads nothing again when no chapter is short', async () => {
    const { read, calls } = reader(result(2, []));
    const found = await withRecovery(read, figuresKept);
    expect(calls).toEqual([[]]);
    expect(found.recovered).toEqual([]);
  });

  it('reads the short chapter’s pictures once and keeps a reading that finds the question', async () => {
    const { read, calls } = reader(result(2, [short]), result(3, []));
    const found = await withRecovery(read, figuresKept);
    expect(calls).toEqual([[], [3, 4]]);
    expect(found.questions).toHaveLength(3);
    expect(found.recovered).toEqual([3, 4]);
  });

  it('keeps the first reading when the second doubts more, and says the gap stays', async () => {
    const worse: Doubt = { check: 'stem', question: 0, lines: [1], detail: 'no stem' };
    const { read, calls } = reader(result(2, [short]), result(3, [worse, short]));
    const found = await withRecovery(read, figuresKept);
    expect(calls).toHaveLength(2);
    expect(found.questions).toHaveLength(2);
    expect(found.detection.doubts).toEqual([short]);
  });

  it('does not read again pages whose pictures were already read', async () => {
    const { read, calls } = reader(result(2, [short]));
    await withRecovery(read, () => true);
    expect(calls).toEqual([[]]);
  });
});
