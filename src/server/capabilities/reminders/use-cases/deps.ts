import type { Clock } from '../../../platform/clock.js';
import type { GoalRepository } from '../adapters/goal-repository.js';
import type { SendPush } from '../adapters/push-sender.js';
import type { PushRepository } from '../adapters/push-repository.js';

/** What weekly goals and reminders need (M44, DEC-52). */
export interface ReminderDeps {
  goals: GoalRepository;
  pushes: PushRepository;
  /** How many questions the account answered in [from, to), in these banks when any (study). */
  answeredBetween(
    ownerId: string,
    from: Date,
    to: Date,
    bankIds?: readonly string[],
  ): Promise<number>;
  /** Whether the bank is the account's own (library). */
  ownsBank(ownerId: string, bankId: string): Promise<boolean>;
  /** The server's public push key; null when it cannot send reminders. */
  publicKey: string | null;
  send: SendPush;
  clock: Clock;
  newId: () => string;
}
