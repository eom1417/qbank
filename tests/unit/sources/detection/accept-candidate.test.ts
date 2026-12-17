import { describe, expect, it } from 'vitest';
import type {
  DraftQuestion,
  FileLines,
  LineRole,
} from '../../../../src/server/capabilities/sources/detection/contract.js';
import {
  proposalOf,
  type Rejection,
} from '../../../../src/server/capabilities/sources/detection/assist/accept.js';
import { acceptCandidate } from '../../../../src/server/capabilities/sources/detection/assist/accept-candidate.js';
import { runChecks } from '../../../../src/server/capabilities/sources/detection/checks/run-checks.js';
import { assemble } from '../../../../src/server/capabilities/sources/detection/link/assemble.js';
import { attachCases } from '../../../../src/server/capabilities/sources/detection/link/media-cases.js';
import {
  frameOfDraft,
  viewOf,
} from '../../../../src/server/capabilities/sources/detection/link/media-view.js';
import { fileOf, label, option, type Row } from '../../../support/detection-links.js';

// A1: the AI's proposal for a region is taken whole or not at all, and only when the file keeps
// every printed answer, option, word and picture where the rules found them.

type Told = [id: number, role: string, letter?: string | null, number?: number | null];
const printed = (letter: string): Row => [
  1,
  `Correct Answer: ${letter}`,
  'answer',
  { letters: [letter] },
];

/** A question the rules are sure of, then one they read as the first one's explanation. */
const LOST: Row[] = [
  label(1, '1. Which drug is first?', 1),
  option(1, 'A. Aspirin', 'A'),
  option(1, 'B. Heparin', 'B'),
  printed('A'),
  [1, 'It acts fast.', 'explanation'],
  [1, 'A girl is seen for fever.', 'explanation'],
  [1, 'A. Rest', 'explanation'],
  [1, 'B. Fluids', 'explanation'],
  [1, 'Question: 2 of 9', 'filler'],
  printed('B'),
];
const FOUND: Told[] = [
  [5, 'stem'],
  [6, 'option', 'A'],
  [7, 'option', 'B'],
  [9, 'answer', 'B'],
];

function world(
  rows: Row[],
  pictures: (q: DraftQuestion[], roles: LineRole[]) => void = () => undefined,
) {
  const built = fileOf(rows);
  const file = { ...built.file, units: { pages: [] } } as unknown as FileLines;
  const reread = (roles: LineRole[]) => {
    const questions = assemble(file, roles);
    const frames = questions.map((q) => frameOfDraft(file, q));
    attachCases(questions, roles, frames, viewOf(file));
    pictures(questions, roles);
    return Promise.resolve({ roles, questions, doubts: runChecks(file, roles, questions) });
  };
  const local = new Map(built.roles.map((role) => [role.line, role]));
  const all = rows.map((_, id) => id);
  const take = async (...regions: Told[][]) => {
    const proposals = regions.map((told) => {
      const lines = told.map(([id, role, letter = null, number = null]) => {
        return { id, role, letter, number, text: null };
      });
      return proposalOf(file, all, local, { lines });
    });
    return acceptCandidate(file, await reread(built.roles), proposals, reread);
  };
  return { take, roles: built.roles };
}

const left = async (rows: Row[], reason: Rejection, ...regions: Told[][]) => {
  const { take, roles } = world(rows);
  const result = await take(...regions);
  expect(result.rejected.map((one) => one.reason)).toEqual(regions.map(() => reason));
  expect(result.roles).toEqual(roles);
  return result;
};

describe('a region that does no harm (A1)', () => {
  it('recovers a question the rules lost, with its own printed answer', async () => {
    const result = await world(LOST).take(FOUND);
    expect(result).toMatchObject({ accepted: 1, rejected: [] });
    expect(result.questions.map((q) => [q.options.length, q.answer?.letters])).toEqual([
      [2, ['A']],
      [2, ['B']],
    ]);
    expect(result.doubts.some((d) => d.check === 'answer_unowned')).toBe(false);
  });

  it('keeps a page footer between the options and their answer out of the questions', async () => {
    const result = await world(LOST).take([...FOUND, [8, 'label', null, 2]]);
    expect(result.questions.map((q) => q.answer?.letters)).toEqual([['A'], ['B']]);
  });

  it('keeps the table headers printed over an option with the question, in doubt', async () => {
    const rows = LOST.toSpliced(7, 0, [1, 'Salt Water', 'explanation']);
    const told: Told[] = [
      [5, 'stem'],
      [6, 'option', 'A'],
      [7, 'heading'],
      [8, 'option', 'B'],
      [10, 'answer', 'B'],
    ];
    const result = await world(rows).take(told);
    expect(result.questions[1]).toMatchObject({ answer: { letters: ['B'] } });
    expect(result.questions[1]?.options.map((o) => o.lines)).toEqual([[6, 7], [8]]);
    expect(result.doubts.filter((d) => d.question === 1).map((d) => d.check)).toContain(
      'option_holds_other',
    );
  });

  it('keeps one question’s vignette in its stem', async () => {
    const rows: Row[] = [
      label(1, '1. A boy is seen.', 1),
      [1, 'What now?', 'stem'],
      ...LOST.slice(1, 4),
    ];
    const result = await world(rows).take([
      [0, 'case'],
      [1, 'stem'],
    ]);
    expect(result.questions[0]).toMatchObject({ labelLine: 0, stem: [1], caseLines: [] });
  });
});

describe('a region left out whole (A1)', () => {
  it('names a line it was not shown, or one line twice', async () => {
    await left(LOST, 'unknown_line', [...FOUND, [99, 'stem']]);
    await left(LOST, 'repeated_line', [...FOUND, [5, 'label']]);
  });

  it('says an answer, a letter or a number the page does not print', async () => {
    await left(LOST, 'not_as_printed', [[9, 'answer', 'A']]);
    await left(LOST, 'not_as_printed', [[4, 'answer', 'A']]);
    await left(LOST, 'not_as_printed', [[6, 'option', 'C']]);
    await left(LOST, 'not_as_printed', [[0, 'label', null, 7]]);
    await left(LOST, 'not_as_printed', [[3, 'explanation']]);
  });

  it('contradicts another region on one line: neither is taken', async () => {
    await left(LOST, 'contradicted', FOUND, [
      [5, 'explanation'],
      [6, 'explanation'],
    ]);
  });

  it('takes words, options or an explanation out of every question', async () => {
    await left(LOST, 'words_lost', [[2, 'filler']]);
    await left(LOST, 'words_lost', [[4, 'filler']]);
    await left(LOST, 'words_lost', [[0, 'explanation']]);
  });
});

describe('a region that would undo what the rules read (A1)', () => {
  it('cuts a printed answer from its options', async () => {
    const rows = LOST.toSpliced(3, 0, [1, 'Think well.', 'unknown']);
    await left(rows, 'answer_unlinked', [[3, 'label']]);
  });

  it('makes a question of words that have neither options nor a printed answer', async () => {
    await left(LOST.slice(0, 6), 'fragment', [[4, 'label']]);
    await left(LOST.slice(0, 6), 'fragment', [[4, 'option', 'C']]);
  });

  it('changes a question the rules had no doubt about', async () => {
    const rows = LOST.slice(0, 5).toSpliced(3, 0, [1, 'given by vein', 'option', { letter: 'B' }]);
    await left(rows, 'sure_question_changed', [[3, 'option', 'C']]);
  });

  it('takes a picture from one question the rules knew to another', async () => {
    const second: Row[] = [label(1, '2. Next?', 2), ...LOST.slice(1, 4)];
    const rows: Row[] = [...LOST.slice(0, 4), [1, 'Figure', 'filler'], ...second];
    const { take } = world(rows, (questions, roles) => {
      const owner = questions[roles[4]?.role === 'tag' ? 0 : 1];
      owner?.pictures.push({ unitId: 'pic' } as DraftQuestion['pictures'][number]);
    });
    const result = await take([[4, 'tag']]);
    expect(result.rejected.map((one) => one.reason)).toEqual(['picture_moved']);
  });

  it('cuts a sentence between the case and the stem', async () => {
    const rows: Row[] = [
      [1, 'A girl who was well', 'unknown'],
      [1, 'until today has fever.', 'unknown'],
      ...LOST.slice(1, 4),
    ];
    const { take } = world(rows);
    const result = await take([
      [0, 'case'],
      [1, 'stem'],
    ]);
    expect(result.rejected.map((one) => one.reason)).toEqual(['case_split']);
  });
});

it('judges each region on its own: one left out does not cost the other (A1)', async () => {
  const result = await world(LOST).take(FOUND, [[2, 'filler']]);
  expect(result.accepted).toBe(1);
  expect(result.rejected.map((one) => one.reason)).toEqual(['words_lost']);
  expect(result.questions).toHaveLength(2);
});
