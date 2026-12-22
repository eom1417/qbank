import { describe, expect, it } from 'vitest';
import { en } from '../../../src/web/platform/i18n/catalog-en.js';
import { sessionTitle } from '../../../src/web/capabilities/study/xr/session-title.js';

const t = (key: keyof typeof en) => en[key];
const session = { mode: 'tutor', kind: 'random', bankNames: ['Cardiology'] };

describe('the name of a session', () => {
  it('is its bank, or how many banks it mixes', () => {
    expect(sessionTitle(t, session)).toBe('Cardiology');
    expect(sessionTitle(t, { ...session, bankNames: ['A', 'B', 'C'] })).toBe('Mixed: 3 banks');
  });

  it('is a retry before anything else', () => {
    expect(sessionTitle(t, { ...session, kind: 'retry' })).toBe('Retry incorrect');
  });

  it('falls back to the mode when no bank is left', () => {
    expect(sessionTitle(t, { ...session, bankNames: [] })).toBe(en['xr.home.tutor']);
    expect(sessionTitle(t, { mode: 'exam', kind: 'random', bankNames: [] })).toBe(
      en['xr.home.exam'],
    );
  });
});
