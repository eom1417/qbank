import { useAction } from '../../../../platform/forms/use-submit.js';

/** Runs one change on the server, then reloads; its error shows next to the trigger. */
export type RunChange = (change: () => Promise<unknown>) => void;

/** One change at a time with its honest error (a taken name, a refused parent), then `after`. */
export function useRunChange(after: () => void) {
  const action = useAction(async (change: () => Promise<unknown>) => {
    await change();
    after();
  });
  const run: RunChange = (change) => void action.run(change);
  return { run, busy: action.busy, error: action.error, fieldErrors: action.fieldErrors };
}
