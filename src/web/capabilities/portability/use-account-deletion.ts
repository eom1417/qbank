import { useState } from 'react';
import type { AccountDeletionResponse } from '../../../contracts/portability.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { deleteAccount } from './api.js';

/** Deleting everything (FR-19-006, FR-19-007): each step's real result, then home once done. */
export function useAccountDeletion() {
  const [report, setReport] = useState<AccountDeletionResponse | null>(null);
  const run = useAction(async () => {
    const result = await deleteAccount();
    setReport(result);
    if (result.complete) window.location.assign('/');
  });
  return { report, run };
}
