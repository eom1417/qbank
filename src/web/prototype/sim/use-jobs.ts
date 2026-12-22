import { useEffect } from 'react';
import { settleJobs } from './import-actions.js';
import { useNow } from './use-now.js';

/** The clock import pages read; it also lets the simulated server finish jobs that are due. */
export function useJobClock(ms = 1000) {
  const now = useNow(ms);
  useEffect(() => settleJobs(now), [now]);
  return now;
}
