import type { AccountResponse, NewExperience } from '../../../contracts/identity.js';

/**
 * Whether this account sees the new experience (BE-15): never when the server switched it off,
 * always when the account chose it, otherwise by default only once the server turned it on.
 */
export function usesNewExperience(
  server: NewExperience | null,
  account: AccountResponse | null,
): boolean {
  if (server === null || server === 'off' || !account) return false;
  const chosen = account.preferences.experience;
  if (chosen === 'auto') return server === 'on';
  return chosen === 'new';
}
