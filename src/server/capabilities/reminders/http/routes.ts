import type { FastifyInstance } from 'fastify';
import {
  type PushKeyResponse,
  PushSubscriptionRequest,
  UnsubscribeRequest,
  WeeklyGoalRequest,
  type WeeklyGoalResponse,
} from '../../../../contracts/reminders.js';
import { parseInput } from '../../../platform/http/validate.js';
import type { RequireActor } from '../../identity/index.js';
import type { ReminderDeps } from '../use-cases/deps.js';
import { setWeeklyGoal, weeklyGoal } from '../use-cases/goals.js';
import { subscribe, testPush, unsubscribe } from '../use-cases/subscriptions.js';

/** Weekly goals and Web Push reminders (M44, DEC-52); every route is the signed-in account's. */
export function registerReminderRoutes(
  app: FastifyInstance,
  deps: ReminderDeps,
  requireActor: RequireActor,
) {
  app.get('/api/goals/weekly', async (request): Promise<WeeklyGoalResponse> =>
    weeklyGoal(deps, await requireActor(request)),
  );
  app.put('/api/goals/weekly', async (request): Promise<WeeklyGoalResponse> => {
    const actor = await requireActor(request);
    const { questions } = parseInput(WeeklyGoalRequest, request.body);
    return setWeeklyGoal(deps, actor, questions);
  });
  app.get('/api/push/key', async (request): Promise<PushKeyResponse> => {
    await requireActor(request);
    return { publicKey: deps.publicKey };
  });
  app.post('/api/push/subscriptions', async (request, reply) => {
    const actor = await requireActor(request);
    await subscribe(deps, actor, parseInput(PushSubscriptionRequest, request.body));
    return reply.code(204).send();
  });
  app.post('/api/push/unsubscribe', async (request, reply) => {
    const actor = await requireActor(request);
    await unsubscribe(deps, actor, parseInput(UnsubscribeRequest, request.body).endpoint);
    return reply.code(204).send();
  });
  app.post('/api/push/test', async (request) => testPush(deps, await requireActor(request)));
}
