import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import type { DispatchBudget } from '../domain/permitted-ai.js';

// C: a hard cap on the requests this server sends to any AI, for a measured run. Each request
// sent is one line of the ledger (time and feature, never content), written before it is sent,
// so a restart, a retry or an escalation never sends one more than the cap.

const linesOf = (file: string) =>
  existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).length : 0;

export function ledgerBudget(file: string, cap: number, now: () => Date): DispatchBudget {
  return {
    take(capability) {
      if (linesOf(file) >= cap) return false;
      appendFileSync(file, `${now().toISOString()} ${capability}\n`);
      return true;
    },
  };
}

/** A cap kept in memory: one scheduled run's own limit (A2). */
export function countedBudget(cap: number): DispatchBudget {
  let sent = 0;
  return {
    take() {
      if (sent >= cap) return false;
      sent += 1;
      return true;
    },
  };
}
