import { useCallback, useEffect, useState } from 'react';
import type { ImportResponse } from '../../../../contracts/sources.js';
import { fetchImports, FINISHED_STAGES } from '../api.js';
import { pollDelay } from '../import-progress.js';

/**
 * The account's imports as the server keeps them (BE-22): loaded on arrival, so they are there
 * again after a reload, and looked at again while any runs; a failed look waits longer.
 */
export function useImportList() {
  const [jobs, setJobs] = useState<readonly ImportResponse[] | null>(null);
  const [failures, setFailures] = useState(0);
  const [round, setRound] = useState(0);
  useEffect(() => {
    let active = true;
    fetchImports().then(
      ({ imports }) => {
        if (!active) return;
        setJobs(imports);
        setFailures(0);
      },
      () => active && setFailures((n) => n + 1),
    );
    return () => {
      active = false;
    };
  }, [round]);
  const running = jobs?.some((job) => !FINISHED_STAGES.has(job.stage)) ?? false;
  const following = running || failures > 0;
  useEffect(() => {
    if (!following) return;
    const timer = setTimeout(() => setRound((n) => n + 1), pollDelay(failures));
    return () => clearTimeout(timer);
  }, [following, failures, jobs]);
  const reload = useCallback(() => setRound((n) => n + 1), []);
  return { jobs, reload, offline: failures > 0 };
}

export type ImportList = ReturnType<typeof useImportList>;
