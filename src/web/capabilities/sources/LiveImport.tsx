import { useCallback, useEffect } from 'react';
import type { ImportResponse } from '../../../contracts/sources.js';
import { useQuery } from '../../platform/api/use-query.js';
import { fetchImport, FINISHED_STAGES } from './api.js';
import { ImportBar } from './ImportBar.js';
import { QueueNote } from './ImportProgress.js';
import { usePolledImport } from './use-polled-import.js';
import { ImportSteps } from './ImportSteps.js';

// M51 (§22): an import still running, followed from what the server keeps, so its progress is
// there again after a reload or on coming back to the bank; the list refreshes when it ends.

function Following({ initial, onEnd }: { initial: ImportResponse; onEnd(): void }) {
  const [job, , offline] = usePolledImport(initial);
  const ended = FINISHED_STAGES.has(job.stage);
  useEffect(() => {
    if (ended) onEnd();
  }, [ended, onEnd]);
  if (ended) return null;
  return (
    <>
      <ImportBar job={job} offline={offline} />
      <QueueNote job={job} />
      <ImportSteps steps={job.steps} />
    </>
  );
}

export function LiveImport({ importId, onEnd }: { importId: string; onEnd(): void }) {
  const load = useCallback(() => fetchImport(importId), [importId]);
  const { state } = useQuery(load);
  if (state.status !== 'ready') return null;
  return <Following key={state.data.id} initial={state.data} onEnd={onEnd} />;
}
