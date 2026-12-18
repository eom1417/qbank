import type { FastifyInstance } from 'fastify';
import type { Clock } from '../../platform/clock.js';
import type { Db } from '../../platform/db/index.js';
import { newId } from '../../platform/ids.js';
import type { RequireActor } from '../identity/index.js';
import { createGoalRepository } from './adapters/goal-repository.js';
import { createPushSender, type SendPush } from './adapters/push-sender.js';
import { createPushRepository } from './adapters/push-repository.js';
import type { VapidKeys } from './adapters/vapid-keys.js';
import { registerReminderRoutes } from './http/routes.js';
import type { ReminderDeps } from './use-cases/deps.js';
import { remindDue } from './use-cases/goals.js';

export { loadVapidKeys, type VapidKeys } from './adapters/vapid-keys.js';
export type { SendPush } from './adapters/push-sender.js';

interface ReminderSettings {
  db: Db;
  clock: Clock;
  requireActor: RequireActor;
  answeredBetween: ReminderDeps['answeredBetween'];
  ownsBank: ReminderDeps['ownsBank'];
  /** The server's push identity; null turns reminders off (goals still work). */
  vapid: VapidKeys | null;
  /** Who runs this server, for the push services (mailto: or https:). */
  subject: string;
  /** Tests replace the network send. */
  send?: SendPush;
}

/** Weekly goals and their Web Push reminders (M44, DEC-52). Study never depends on this. */
export function createReminders(settings: ReminderSettings) {
  const { vapid, clock } = settings;
  const send =
    settings.send ??
    (vapid
      ? createPushSender({ keys: vapid, subject: settings.subject, now: () => clock.now() })
      : async () => 'failed' as const);
  const deps = {
    goals: createGoalRepository(settings.db),
    pushes: createPushRepository(settings.db),
    answeredBetween: settings.answeredBetween,
    ownsBank: settings.ownsBank,
    publicKey: vapid?.publicKey ?? null,
    send,
    clock,
    newId,
  };
  return {
    /** The reminder check (main.ts, every few minutes). */
    remindDue: () => remindDue(deps),
    register: (app: FastifyInstance) => registerReminderRoutes(app, deps, settings.requireActor),
  };
}
