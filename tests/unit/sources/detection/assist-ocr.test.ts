import { describe, expect, it } from 'vitest';
import type {
  FileLines,
  Line,
  LineRole,
} from '../../../../src/server/capabilities/sources/detection/contract.js';
import {
  assistDoubts,
  rolesLessonFor,
} from '../../../../src/server/capabilities/sources/detection/assist/assist-doubts.js';
import { assemble } from '../../../../src/server/capabilities/sources/detection/link/assemble.js';
import { runChecks } from '../../../../src/server/capabilities/sources/detection/checks/run-checks.js';
import { LIGHT, lessonWorld, recorded } from '../../../support/lesson-world.js';

// A2: OCR fixes are a feature of their own: asked and taken with the detection's help off.
const texts: [string, 'text' | 'ocr'][] = [
  ['1.', 'text'],
  ['Wh1ch drug lowers potasslum?', 'ocr'],
  ['A. Insulin', 'text'],
  ['B. Saline', 'text'],
];
const lines = texts.map(([text, source], id): Line => ({
  ...{ id, page: 1, text, words: [], source, unitId: `u${id}`, rtl: false, deviceNote: false },
  box: { x0: 0, y0: id * 10, x1: 90, y1: id * 10 + 8 },
  confidence: source === 'ocr' ? 60 : null,
}));
const file = { lines, units: { pages: [] }, pages: [], layout: {} } as unknown as FileLines;
const roles: LineRole[] = ['label', 'stem', 'option', 'option'].map((role, line) => ({
  line,
  role: role as LineRole['role'],
  confidence: 0.9,
  ...(role === 'option' ? { letter: line === 2 ? 'A' : 'B' } : {}),
}));
const reread = (next: LineRole[]) => {
  const questions = assemble(file, next);
  return Promise.resolve({ roles: next, questions, doubts: runChecks(file, next, questions) });
};

describe('OCR fixes without the detection’s help', () => {
  it('ask about the unsure OCR line with no doubt, take its fix and change no role', async () => {
    const reply = { id: 1, role: 'explanation', number: null, letter: null };
    const fixed = 'Which drug lowers potassium?';
    const world = lessonWorld({
      [LIGHT]: [recorded({ items: [{ n: 1, lines: [{ ...reply, text: fixed }] }] })],
    });
    const source = { file, roles, doubts: [] };
    const uses = { detect: false, ocr: true };
    const run = await assistDoubts(world.deps, 'f.pdf', source, reread, async () => {}, uses);
    expect(world.calls).toHaveLength(1);
    expect(world.calls[0]?.request.capability).toEqual(['ocr']);
    expect([...run.candidate.corrections]).toEqual([[1, fixed]]);
    expect(run.candidate.roles).toEqual(roles);
    expect(run.candidate.accepted).toBe(0);
  });

  it('name only the chosen features, so the boundary checks each (A2)', () => {
    const served = (detect: boolean, ocr: boolean) => rolesLessonFor({ detect, ocr }).capability;
    expect(served(true, true)).toEqual(['detect', 'ocr']);
    expect(served(true, false)).toEqual(['detect']);
    expect(served(false, true)).toEqual(['ocr']);
  });

  it('ask nothing when neither feature is chosen', async () => {
    const world = lessonWorld({ [LIGHT]: [] });
    const uses = { detect: false, ocr: false };
    const source = { file, roles, doubts: [] };
    await assistDoubts(world.deps, 'f.pdf', source, reread, async () => {}, uses);
    expect(world.calls).toHaveLength(0);
  });
});
