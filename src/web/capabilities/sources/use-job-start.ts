import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAction } from '../../platform/forms/use-submit.js';

/**
 * A panel that starts a new job on a source (re-check, read again): closed until opened, then
 * on to the job's report. `queue` gives null when there is nothing to start yet.
 */
export function useJobStart(queue: () => Promise<{ id: string } | null>) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const start = useAction(async () => {
    const job = await queue();
    if (job) void navigate(`/imports/${job.id}`);
  });
  return { open, setOpen, start };
}
