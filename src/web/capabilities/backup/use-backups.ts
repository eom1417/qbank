import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { backUpNow, fetchBackups } from './api.js';

/** This install's backups (M17.2), and one more made now; the list reloads after it. */
export function useBackups() {
  const { state, reload } = useQuery(fetchBackups);
  const now = useAction(async () => {
    await backUpNow();
    reload();
  });
  return { state, now };
}
