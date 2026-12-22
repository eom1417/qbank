import type { FastifyInstance } from 'fastify';
import { BulkMarkRequest } from '../../../../contracts/browse.js';
import { MarkRequest } from '../../../../contracts/study.js';
import { parseInput } from '../../../platform/http/validate.js';
import type { RequireActor } from '../../identity/index.js';
import type { createMarkRepository } from '../adapters/study-pool.js';
import { owned, type QuestionsDeps } from '../use-cases/question-actions.js';

type IdParams = { Params: { id: string } };

interface MarkDeps extends QuestionsDeps {
  marks: ReturnType<typeof createMarkRepository>;
}

/** The owner's flag and favourite on a question (FR-12-007, UAT-044). */
export function registerMarkRoutes(
  app: FastifyInstance,
  deps: MarkDeps,
  requireActor: RequireActor,
) {
  const current = async (accountId: string, id: string) => {
    const [saved] = await deps.marks.marksOf(accountId, [id]);
    return { flagged: saved?.flagged ?? false, favorite: saved?.favorite ?? false };
  };
  app.get<IdParams>('/api/questions/:id/mark', async (request) => {
    const actor = await requireActor(request);
    await owned(deps, actor, request.params.id);
    return current(actor.accountId, request.params.id);
  });
  // Every question is checked first: one not the owner's changes nothing (neutral not-found).
  app.post('/api/questions/marks', async (request) => {
    const actor = await requireActor(request);
    const { questionIds, ...mark } = parseInput(BulkMarkRequest, request.body);
    const ids = [...new Set(questionIds)];
    for (const id of ids) await owned(deps, actor, id);
    for (const id of ids) await deps.marks.setMark(actor.accountId, id, mark, deps.clock.now());
    return { changed: ids.length };
  });
  app.put<IdParams>('/api/questions/:id/mark', async (request) => {
    const actor = await requireActor(request);
    const mark = parseInput(MarkRequest, request.body);
    await owned(deps, actor, request.params.id);
    await deps.marks.setMark(actor.accountId, request.params.id, mark, deps.clock.now());
    return current(actor.accountId, request.params.id);
  });
}
