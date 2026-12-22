import { useCallback } from 'react';
import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { previewRestore, restoreBackup } from './api.js';

/**
 * What restoring one backup brings back against what is here now, and the restore itself.
 * Everything on screen changes with it, so a fresh load shows the restored install as it is.
 */
export function useRestore(id: string) {
  const { state } = useQuery(useCallback(() => previewRestore(id), [id]));
  const restore = useAction(async () => {
    await restoreBackup(id);
    window.location.reload();
  });
  return { state, restore };
}
