import { describe, expect, it } from 'vitest';
import type { SessionResponse } from '../../../src/contracts/study.js';
import { atOf, exitOf } from '../../../src/web/capabilities/study/StudyWorkspaceScreen.js';
import { openingPosition } from '../../../src/web/capabilities/study/use-tutor.js';
import { reviewPath } from '../../../src/web/capabilities/study/xr/session-title.js';

// S-14: a result row opens the review workspace at its own question.

const session = { total: 5, position: 4 } as SessionResponse;

describe('opening a result row at its question', () => {
  it('links each row to the review workspace at its position', () => {
    expect(reviewPath('s1', 2)).toBe('/study/sessions/s1?at=2');
    expect(reviewPath('s1')).toBe('/study/sessions/s1');
  });

  it('reads only a whole, non-negative position from the address', () => {
    expect(atOf('3')).toBe(3);
    expect(atOf('0')).toBe(0);
    for (const bad of [null, '', ' ', '-1', '1.5', 'x', 'Infinity']) expect(atOf(bad)).toBeNull();
  });

  it('opens the asked question when the session has it, else where the session stands', () => {
    expect(openingPosition(1, session)).toBe(1);
    expect(openingPosition(null, session)).toBe(4);
    expect(openingPosition(5, session)).toBe(4);
  });

  it('leaves a finished session to its results and a running one to the sessions list', () => {
    expect(exitOf('s1', true)).toBe('/study/sessions/s1/summary');
    expect(exitOf('s1', false)).toBe('/study/history?tab=active');
  });
});
