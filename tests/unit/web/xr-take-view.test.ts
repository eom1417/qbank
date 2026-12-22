import { describe, expect, it } from 'vitest';
import type { TakeItemResponse, TakeStateResponse } from '../../../src/contracts/take.js';
import { shapeQuestion } from '../../../src/web/capabilities/study/engine/question-view.js';
import {
  takeCells,
  takeItemState,
  takePartsOf,
  takeRules,
} from '../../../src/web/capabilities/take/xr/take-view.js';

// C-9, S-21, S-27: a share-link attempt in the study workspace, under the share's rules only.

const PIC = '11111111-1111-4111-8111-111111111111';
const EXPLAIN_PIC = '33333333-3333-4333-8333-333333333333';

const state = (over: Partial<TakeStateResponse['allowed']> = {}): TakeStateResponse => ({
  kind: 'exam',
  name: 'Cardiology quiz',
  presenter: 'Dr A',
  status: 'active',
  total: 3,
  answered: 1,
  position: 1,
  secondsLeft: 600,
  allowed: { navigation: 'free', flag: true, feedbackEachQuestion: false, ...over },
  items: [
    { position: 0, answered: true, flagged: false },
    { position: 1, answered: false, flagged: true },
    { position: 2, answered: false, flagged: false },
  ],
});

const item = (over: Partial<TakeItemResponse> = {}): TakeItemResponse => ({
  position: 1,
  total: 3,
  stem: 'A man has chest pain.',
  options: [
    { letter: 'A', label: 'A.', text: 'Aspirin' },
    { letter: 'B', label: 'B.', text: 'Rest' },
  ],
  multiSelect: false,
  pictureIds: [PIC],
  optionPictureIds: {},
  case: null,
  saved: ['A'],
  flagged: true,
  changeable: true,
  feedback: null,
  ...over,
});

describe('the rules of a share-link attempt', () => {
  it('runs an exam share as a limited exam, timed and with the share flag as the mark', () => {
    const rules = takeRules(state(), 1000, 5);
    expect(rules).toEqual({
      mode: 'exam',
      review: false,
      forwardOnly: false,
      usesMark: true,
      deadline: 1000,
      startedAt: 5,
      limited: true,
    });
  });

  it('runs a practice that reveals each answer as Tutor, and forward-only when set', () => {
    const rules = takeRules(
      state({ feedbackEachQuestion: true, navigation: 'forward', flag: false }),
      undefined,
      0,
    );
    expect(rules).toMatchObject({ mode: 'tutor', forwardOnly: true, usesMark: false });
  });
});

describe('the map of a share-link attempt', () => {
  it('shows answered and flagged as the server keeps them, never right or wrong', () => {
    const cells = takeCells(state());
    expect(cells.map((c) => [c.answered, c.marked, c.locked])).toEqual([
      [true, false, false],
      [false, true, false],
      [false, false, false],
    ]);
    expect(cells.every((c) => c.result === undefined)).toBe(true);
  });

  it('locks the questions behind a forward-only share', () => {
    const cells = takeCells(state({ navigation: 'forward' }));
    expect(cells.map((c) => c.locked)).toEqual([true, false, false]);
  });
});

describe('a share-link question in the workspace', () => {
  const url = (id: string) => (id === PIC ? `blob:${id}` : null);

  it('reveals nothing before the server sends feedback, and shows pictures once they arrive', () => {
    const { view, reveal } = shapeQuestion('take:1', takePartsOf(item()), url);
    expect(reveal).toBeNull();
    expect(view.source).toBe('');
    expect(view.media[PIC]?.src).toBe(`blob:${PIC}`);
    const waiting = shapeQuestion('take:1', takePartsOf(item()), () => null);
    expect(waiting.view.media).toEqual({});
  });

  it('reveals the key and explanation only from the feedback', () => {
    const feedback = {
      correct: false,
      answers: ['B'],
      explanation: 'Rest first.',
      pictureIds: [EXPLAIN_PIC],
    };
    const { reveal } = shapeQuestion('take:1', takePartsOf(item({ feedback })), url);
    expect(reveal?.correct).toEqual(['B']);
    expect(reveal?.explanation[0]).toEqual({ kind: 'p', text: 'Rest first.' });
    expect(reveal?.explanation[1]).toEqual({ kind: 'figure', mediaId: EXPLAIN_PIC });
  });

  it('keeps the choice, the flag as the mark, and locks what the server no longer allows', () => {
    const open = takeItemState(item(), ['A']);
    expect(open).toMatchObject({ chosen: ['A'], submitted: false, locked: false });
    expect(open.mark.on).toBe(true);
    expect(open.flag.on).toBe(false);
    const locked = takeItemState(item({ changeable: false }), ['A']);
    expect(locked.locked).toBe(true);
  });
});
