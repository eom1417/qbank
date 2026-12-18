import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadVapidKeys } from '../../src/server/capabilities/reminders/index.js';
import { useReviewSuite } from './questions.js';

/**
 * A suite whose clock the test sets and whose Web Push sends are recorded, not sent (M44, M51).
 * Call it at the top of the file.
 */
export function usePushSuite(now: () => Date) {
  const pushed: string[] = [];
  const send = async (endpoint: string) => {
    pushed.push(endpoint);
    return 'sent' as const;
  };
  const vapid = loadVapidKeys(mkdtempSync(join(tmpdir(), 'vapid-')));
  const suite = useReviewSuite({ clock: { now }, push: { vapid, send } });
  return { suite, pushed, remind: () => suite.app().reminders.remindDue() };
}
