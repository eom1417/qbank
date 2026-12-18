import { describe, expect, it } from 'vitest';
import type {
  Doubt,
  FileLines,
  Line,
  LineRole,
  LineSource,
} from '../../../../src/server/capabilities/sources/detection/contract.js';
import { assistDoubts } from '../../../../src/server/capabilities/sources/detection/assist/assist-doubts.js';
import { regionsOf } from '../../../../src/server/capabilities/sources/detection/assist/regions.js';
import { assemble } from '../../../../src/server/capabilities/sources/detection/link/assemble.js';
import { runChecks } from '../../../../src/server/capabilities/sources/detection/checks/run-checks.js';
import { modelFor } from '../../../../src/server/capabilities/sources/domain/pipeline/approved-models.js';
import { LIGHT, NOW, lessonWorld, recorded, textOf } from '../../../support/lesson-world.js';

// M39 step 6: the AI points at line ids and roles; only an OCR line's spelling may be fixed.

const line = (id: number, text: string, source: LineSource = 'text'): Line => ({
  id,
  page: 1,
  box: { x0: 0, y0: id * 10, x1: 100, y1: id * 10 + 8 },
  text,
  words: [],
  source,
  unitId: `u${id}`,
  rtl: false,
  confidence: source === 'text' ? null : 70,
  deviceNote: false,
});
/** The detection's help without OCR fixes (A2). */
const DETECT_ONLY = { detect: true, ocr: false };

const fileOf = (lines: Line[]): FileLines =>
  ({ lines, units: { pages: [] }, pages: [], layout: {} }) as unknown as FileLines;
const rule = (id: number, role: LineRole['role'], confidence = 0.8): LineRole => ({
  line: id,
  role,
  confidence,
});
const doubt = (lines: number[], question = 0): Doubt => ({
  check: 'stem',
  question,
  lines,
  detail: 'synthetic doubt',
});
const answer = (id: number, role: string, extra: Record<string, unknown> = {}) => ({
  id,
  role,
  number: null,
  letter: null,
  text: null,
  ...extra,
});

const FILE = fileOf([
  line(0, '1.'),
  line(1, 'Wh1ch synthet1c drug is first?', 'ocr'),
  line(2, 'A. Drug one'),
  line(3, 'B. Drug two'),
  line(4, '2.'),
  line(5, 'Another synthetic stem'),
]);
const ROLES = [
  rule(0, 'label'),
  rule(1, 'unknown', 0.3),
  rule(2, 'stem', 0.4),
  rule(3, 'option'),
  rule(4, 'label'),
  rule(5, 'stem'),
];

/** The file linked and checked again with other roles, as the detection does it. */
const rereadOf = (file: FileLines) => (roles: LineRole[]) => {
  const questions = assemble(file, roles);
  return Promise.resolve({ roles, questions, doubts: runChecks(file, roles, questions) });
};

async function assistOnce(lines: ReturnType<typeof answer>[]) {
  const world = lessonWorld({ [LIGHT]: [recorded({ items: [{ n: 1, lines }] })] });
  const progress: [number, number][] = [];
  const result = await assistDoubts(
    world.deps,
    'synthetic.pdf',
    { file: FILE, roles: ROLES, doubts: [doubt([1, 2])] },
    rereadOf(FILE),
    (d, t) => {
      progress.push([d, t]);
      return Promise.resolve();
    },
  );
  return { ...world, result, candidate: result.candidate, progress };
}

describe('assist: the region of a doubt (M39 step 6)', () => {
  it('runs from the label before the doubt to the label after it', () => {
    expect(regionsOf(doubt([1, 2]), ROLES, 6)).toEqual([[0, 1, 2, 3, 4]]);
    expect(regionsOf(doubt([5]), ROLES, 6)).toEqual([[4, 5]]);
    expect(regionsOf(doubt([]), ROLES, 6)).toEqual([]);
  });

  it('is approved for the same models as D6.1', () => {
    expect(modelFor('D3.roles', 'claude', 'light')).toBe(modelFor('D6.1', 'claude', 'light'));
  });
});

describe('assist: accepting the model answer (M39 step 6)', () => {
  it('replaces the rule roles with the model roles and shows ids with OCR marks', async () => {
    const { result, candidate, calls, progress } = await assistOnce([
      answer(1, 'stem'),
      answer(2, 'option', { letter: 'a' }),
      answer(3, 'bogus'),
    ]);
    expect(candidate).toMatchObject({ accepted: 1, rejected: [] });
    expect(candidate.roles[1]).toEqual({ line: 1, role: 'stem', confidence: 0.9, byModel: true });
    expect(candidate.roles[2]).toEqual({
      line: 2,
      role: 'option',
      letter: 'A',
      confidence: 0.9,
      byModel: true,
    });
    expect(candidate.roles[3]).toEqual(ROLES[3]);
    expect(candidate.roles).toHaveLength(6);
    expect(result.failure).toBeNull();
    expect(result.usage).toMatchObject([{ lesson: 'D3.roles', model: LIGHT }]);
    expect(progress).toEqual([[1, 1]]);
    expect(textOf(calls, 0)).toContain('1 [ocr]: Wh1ch synthet1c drug is first?');
    expect(textOf(calls, 0)).toContain('2: A. Drug one');
  });

  it('accepts an OCR spelling fix but never text on a text-layer line', async () => {
    const { candidate } = await assistOnce([
      answer(1, 'stem', { text: 'Which synthetic drug is first?' }),
      answer(2, 'option', { letter: 'A', text: 'A. Drug one' + ' is the best choice' }),
      answer(3, 'option', { letter: 'B', text: 'B. Drug two' }),
    ]);
    expect([...candidate.corrections]).toEqual([[1, 'Which synthetic drug is first?']]);
  });

  it('rejects a large rewrite of an OCR line but keeps its role', async () => {
    const { candidate } = await assistOnce([
      answer(1, 'stem', { text: 'Name the kidney hormone released in shock' }),
    ]);
    expect(candidate.corrections.size).toBe(0);
    expect(candidate.roles[1]).toMatchObject({ role: 'stem', byModel: true });
  });
});

describe('assist: a lesson failure stops the step (M39 step 6)', () => {
  it('returns the regions done so far with the failure and when to resume', async () => {
    const lines = Array.from({ length: 11 }, (_, q) => [
      line(2 * q, `${q + 1}.`),
      line(2 * q + 1, 'Wh1ch drug', 'ocr'),
    ]).flat();
    const roles = lines.map((l) => rule(l.id, l.id % 2 === 0 ? 'label' : 'unknown', 0.3));
    const doubts = Array.from({ length: 11 }, (_, q) => doubt([2 * q + 1], q));
    const items = Array.from({ length: 10 }, (_, q) => ({
      n: q + 1,
      lines: [answer(2 * q + 1, 'stem', { text: 'Which drug' })],
    }));
    const world = lessonWorld({
      [LIGHT]: [recorded({ items }), { ok: false, failure: 'no_quota' }],
    });
    const progress: number[] = [];
    const file = fileOf(lines);
    const source = { file, roles, doubts };
    const result = await assistDoubts(world.deps, 'f.pdf', source, rereadOf(file), (d) => {
      progress.push(d);
      return Promise.resolve();
    });
    expect(result.failure).toBe('no_quota');
    expect(result.resumeAfter).toEqual(new Date(NOW.getTime() + 60 * 60_000));
    expect(result.candidate.roles[19]).toMatchObject({ role: 'stem', byModel: true });
    expect(result.candidate.roles[21]).toEqual(roles[21]);
    expect(result.candidate.corrections.size).toBe(10);
    expect(progress).toEqual([10]);
  });
});

const rolesOf = (names: [LineRole['role'], number][]) =>
  names
    .flatMap(([role, count]) => Array.from({ length: count }, () => role))
    .map((role, id) => rule(id, role));

describe('assist: what a region shows (A1)', () => {
  it('leaves out only the middle of a long explanation, and says so', async () => {
    const roles = rolesOf([
      ['answer', 1],
      ['explanation', 70],
      ['label', 1],
      ['stem', 3],
      ['option', 2],
      ['answer', 1],
    ]);
    const [region] = regionsOf(doubt([71]), roles, roles.length);
    expect(region).toEqual([
      0,
      ...[1, 2, 3, 4, 5, 6],
      ...[65, 66, 67, 68, 69, 70],
      71,
      72,
      73,
      74,
      75,
      76,
      77,
    ]);
    const lines = roles.map((role) => line(role.line, `Source row ${role.line}`));
    const world = lessonWorld({
      [LIGHT]: [recorded({ items: [{ n: 1, lines: [answer(72, 'stem')] }] })],
    });
    const source = { file: fileOf(lines), roles, doubts: [doubt([71])] };
    await assistDoubts(world.deps, 'f.pdf', source, rereadOf(source.file), async () => {});
    expect(textOf(world.calls, 0)).toContain('(58 lines of explanation not shown here)');
  });

  it('asks nothing when the question around the doubt does not fit', () => {
    const roles = rolesOf([
      ['label', 1],
      ['stem', 128],
      ['label', 1],
    ]);
    expect(regionsOf(doubt([110]), roles, 130)).toEqual([]);
  });
});

describe('assist: what is worth a region (A1)', () => {
  it('shows two far places of one doubt apart, each with its own question', () => {
    const roles = rolesOf([
      ['label', 1],
      ['stem', 3],
      ['answer', 1],
      ['explanation', 100],
      ['label', 1],
      ['stem', 3],
      ['answer', 1],
    ]);
    expect(regionsOf(doubt([2, 106]), roles, roles.length)).toEqual([
      [0, 1, 2, 3, 4],
      [105, 106, 107, 108, 109],
    ]);
  });

  it('asks nothing about a number the file simply does not print', async () => {
    const world = lessonWorld({ [LIGHT]: [] });
    const source = { file: FILE, roles: ROLES, doubts: [{ ...doubt([1]), harmless: true }] };
    const result = await assistDoubts(
      world.deps,
      'f.pdf',
      source,
      rereadOf(FILE),
      async () => {},
      DETECT_ONLY,
    );
    expect(world.calls).toHaveLength(0);
    expect(result.candidate.roles).toEqual(ROLES);
  });
});

it('shows every line of a long unknown run instead of silently dropping the tail', async () => {
  const lines = Array.from({ length: 130 }, (_, id) => line(id, `Source row ${id}`));
  const replies = [0, 60, 120].map((id, at) => ({ n: at + 1, lines: [answer(id, 'stem')] }));
  const world = lessonWorld({ [LIGHT]: [recorded({ items: replies })] });
  await assistDoubts(
    world.deps,
    'sample.pdf',
    {
      file: fileOf(lines),
      roles: lines.map((l) => rule(l.id, 'unknown')),
      doubts: [doubt(lines.map((l) => l.id))],
    },
    rereadOf(fileOf(lines)),
    async () => {},
  );
  const prompt = textOf(world.calls, 0);
  for (const id of [0, 59, 60, 119, 120, 129]) expect(prompt).toContain(`${id}: Source row ${id}`);
});
