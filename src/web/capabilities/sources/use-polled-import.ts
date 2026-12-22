import { useEffect, useState } from 'react';
import type { ImportResponse } from '../../../contracts/sources.js';
import { fetchImport, FINISHED_STAGES } from './api.js';
import { pollDelay } from './import-progress.js';

/**
 * Follows one import until it ends (UI-08); `setJob` restarts it with a newer state. A failed
 * look never stops following (M51): the next waits longer, and coming back online looks again.
 */
export function usePolledImport(initial: ImportResponse) {
  const [job, setJob] = useState(initial);
  const [failures, setFailures] = useState(0);
  useEffect(() => {
    if (FINISHED_STAGES.has(job.stage)) return;
    const look = () =>
      void fetchImport(job.id).then(
        (next) => {
          setFailures(0);
          setJob(next);
        },
        () => setFailures((count) => count + 1),
      );
    const timer = setTimeout(look, pollDelay(failures));
    window.addEventListener('online', look);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', look);
    };
  }, [job, failures]);
  return [job, setJob, failures > 0] as const;
}
