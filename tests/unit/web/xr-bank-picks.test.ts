import { describe, expect, it } from 'vitest';
import {
  NO_BANK_PICKS,
  studiedBanks,
  toggleBank,
} from '../../../src/web/capabilities/study/bank-picks.js';
import type { StudyBank } from '../../../src/web/capabilities/study/use-study-libraries.js';

const bank = (id: string, library: string) =>
  ({ id, name: id.toUpperCase(), library }) as StudyBank;
const banks = [bank('a', 'own'), bank('b', 'own'), bank('c', 'friend')];

describe('banks ticked in the study builder', () => {
  it('ticks and unticks within one library', () => {
    const one = toggleBank(banks, NO_BANK_PICKS, 'a');
    const two = toggleBank(banks, one, 'b');
    expect(two).toEqual({ ticked: ['a', 'b'], removed: [] });
    expect(toggleBank(banks, two, 'a').ticked).toEqual(['b']);
  });

  it('removes the picks of another library by name: one session, one library', () => {
    const own = { ticked: ['a', 'b'], removed: [] };
    expect(toggleBank(banks, own, 'c')).toEqual({ ticked: ['c'], removed: ['A', 'B'] });
  });

  it('studies the whole own library when nothing is ticked, never a shared one', () => {
    expect(studiedBanks(banks, [])).toEqual(['a', 'b']);
    expect(studiedBanks(banks, ['c'])).toEqual(['c']);
    expect(studiedBanks([], [])).toEqual([]);
  });
});
