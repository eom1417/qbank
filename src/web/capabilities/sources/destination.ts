import { createBank } from '../library/api.js';

/** The destination value that means "create a new bank with this name" (FR-04-003). */
export const NEW_BANK = 'new';

/** The bank the files go to: the chosen one, or a new one created first with the given name. */
export async function bankFor(bankId: string, newName: string) {
  if (bankId !== NEW_BANK) return bankId;
  return (await createBank({ name: newName })).id;
}
