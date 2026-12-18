import type { FastifyInstance } from 'fastify';
import {
  CreateRoundRequest,
  type MonthlyHistoryResponse,
  type RoundListResponse,
  StartRoundRequest,
  type WeeklyReviewResponse,
} from '../../../../contracts/study-rounds.js';
import { parseInput } from '../../../platform/http/validate.js';
import type { RequireActor } from '../../identity/index.js';
import type { StudyDeps } from '../use-cases/deps.js';
import { monthlyHistory, startRound, weeklyReview } from '../use-cases/round-sessions.js';
import { archiveRound, createRound, listRounds } from '../use-cases/rounds.js';

type IdParams = { Params: { id: string } };

/** Weekly shared reviews and monthly assessments (M45–M46, DEC-53). */
export function registerRoundRoutes(
  app: FastifyInstance,
  deps: StudyDeps,
  requireActor: RequireActor,
) {
  app.get('/api/study/rounds', async (request): Promise<RoundListResponse> =>
    listRounds(deps, await requireActor(request)),
  );
  app.post('/api/study/rounds', async (request, reply) => {
    const actor = await requireActor(request);
    const id = await createRound(deps, actor, parseInput(CreateRoundRequest, request.body));
    return reply.code(201).send({ id });
  });
  app.post<IdParams>('/api/study/rounds/:id/archive', async (request, reply) => {
    await archiveRound(deps, await requireActor(request), request.params.id);
    return reply.code(204).send();
  });
  app.post<IdParams>('/api/study/rounds/:id/start', async (request, reply) => {
    const actor = await requireActor(request);
    const { kind } = parseInput(StartRoundRequest, request.body);
    return reply.code(201).send(await startRound(deps, actor, request.params.id, kind));
  });
  app.get<IdParams>(
    '/api/study/rounds/:id/weekly',
    async (request): Promise<WeeklyReviewResponse> =>
      weeklyReview(deps, await requireActor(request), request.params.id),
  );
  app.get<IdParams>(
    '/api/study/rounds/:id/monthly',
    async (request): Promise<MonthlyHistoryResponse> =>
      monthlyHistory(deps, await requireActor(request), request.params.id),
  );
}
