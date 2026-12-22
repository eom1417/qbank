import type { FastifyInstance } from 'fastify';
import {
  CreateRoundRequest,
  type MonthlyCompareResponse,
  type MonthlyHistoryResponse,
  type RoundChoices,
  type RoundListResponse,
  StartRoundRequest,
  UpdateRoundChoicesRequest,
  type WeeklyExamCompareResponse,
  type WeeklyExamHistoryResponse,
  type WeeklyReviewResponse,
} from '../../../../contracts/study-rounds.js';
import { parseInput } from '../../../platform/http/validate.js';
import type { RequireActor } from '../../identity/index.js';
import type { StudyDeps } from '../use-cases/deps.js';
import {
  monthlyCompare,
  monthlyHistory,
  myChoices,
  updateMyChoices,
  weeklyExamCompare,
  weeklyExamHistory,
} from '../use-cases/round-members.js';
import { startRound, weeklyReview } from '../use-cases/round-sessions.js';
import { archiveRound, createRound, listRounds } from '../use-cases/rounds.js';

type IdParams = { Params: { id: string } };

/** Weekly shared reviews, monthly assessments and members' own choices (M45–M46, M51, DEC-53). */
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
  registerRoundMemberRoutes(app, deps, requireActor);
}

/**
 * A member's own choices, their own weekly exams (DEC-67), and this period's comparison among
 * those who consented (M51).
 */
function registerRoundMemberRoutes(
  app: FastifyInstance,
  deps: StudyDeps,
  requireActor: RequireActor,
) {
  app.get<IdParams>(
    '/api/study/rounds/:id/monthly/compare',
    async (request): Promise<MonthlyCompareResponse> =>
      monthlyCompare(deps, await requireActor(request), request.params.id),
  );
  app.get<IdParams>(
    '/api/study/rounds/:id/weekly-exam',
    async (request): Promise<WeeklyExamHistoryResponse> =>
      weeklyExamHistory(deps, await requireActor(request), request.params.id),
  );
  app.get<IdParams>(
    '/api/study/rounds/:id/weekly-exam/compare',
    async (request): Promise<WeeklyExamCompareResponse> =>
      weeklyExamCompare(deps, await requireActor(request), request.params.id),
  );
  app.get<IdParams>('/api/study/rounds/:id/me', async (request): Promise<RoundChoices> =>
    myChoices(deps, await requireActor(request), request.params.id),
  );
  app.put<IdParams>('/api/study/rounds/:id/me', async (request): Promise<RoundChoices> => {
    const actor = await requireActor(request);
    const choices = parseInput(UpdateRoundChoicesRequest, request.body);
    return updateMyChoices(deps, actor, request.params.id, choices);
  });
}
