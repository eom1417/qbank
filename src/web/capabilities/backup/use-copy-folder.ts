import { useState } from 'react';
import { CopySettingsResponse } from '../../../contracts/backup.js';
import { apiRequest } from '../../platform/api/client.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';

const fetchCopy = () => apiRequest('GET', '/api/backups/copy', CopySettingsResponse);
const chooseFolder = (folder: string | null) =>
  apiRequest('PUT', '/api/backups/copy', CopySettingsResponse, { folder });

/**
 * The folder every backup is also copied to (a folder a cloud app syncs): the saved one, the
 * one being typed, and saving or clearing it; the server checks the path.
 */
export function useCopyFolder() {
  const { state, reload } = useQuery(fetchCopy);
  const [typed, setTyped] = useState<string | null>(null);
  const save = useAction(async (next: string | null) => {
    await chooseFolder(next);
    setTyped(null);
    reload();
  });
  const copy = state.status === 'ready' ? state.data : null;
  const folder = typed ?? copy?.folder ?? '';
  const wanted = (typed ?? '').trim();
  const problem = save.fieldErrors['folder'];
  return { copy, folder, setFolder: setTyped, wanted, save, problem };
}
