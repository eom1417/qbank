import type { StudyBank } from './use-study-libraries.js';

/** The banks ticked in the builder, and the ones a tick in another library removed (by name). */
export interface BankPicks {
  ticked: string[];
  removed: string[];
}

export const NO_BANK_PICKS: BankPicks = { ticked: [], removed: [] };

/**
 * Ticks or unticks a bank. A session is over one library (DEC-51), so ticking a bank of another
 * one removes the picks of the first, and says which.
 */
export function toggleBank(banks: readonly StudyBank[], picks: BankPicks, id: string): BankPicks {
  if (picks.ticked.includes(id))
    return { ticked: picks.ticked.filter((b) => b !== id), removed: [] };
  const library = banks.find((b) => b.id === id)?.library;
  const others = banks.filter((b) => picks.ticked.includes(b.id) && b.library !== library);
  const gone = new Set(others.map((b) => b.id));
  return {
    ticked: [...picks.ticked.filter((b) => !gone.has(b)), id],
    removed: others.map((b) => b.name),
  };
}

/** The banks studied: the ticked ones, or with none ticked the whole first library (the own). */
export function studiedBanks(banks: readonly StudyBank[], ticked: readonly string[]): string[] {
  if (ticked.length > 0) return [...ticked];
  return banks.filter((b) => b.library === banks[0]?.library).map((b) => b.id);
}
