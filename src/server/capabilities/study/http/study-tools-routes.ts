import type { FastifyInstance } from 'fastify';
import { ReportRequest } from '../../../../contracts/review.js';
import { MarkRequest } from '../../../../contracts/study.js';
import {
  EliminatedRequest,
  HighlightChangeRequest,
  NewHighlightRequest,
} from '../../../../contracts/study-tools.js';
import { parseInput } from '../../../platform/http/validate.js';
import type { RequireActor } from '../../identity/index.js';
import type { StudyDeps } from '../use-cases/deps.js';
import {
  addHighlight,
  changeHighlight,
  listHighlights,
  removeHighlight,
  setEliminated,
} from '../use-cases/study-tools.js';
import { markItem, reportItem } from '../use-cases/item-marks.js';
import { sessionMap } from '../use-cases/session-map.js';

type ItemParams = { Params: { id: string; position: string } };
type HighlightParams = { Params: { id: string; position: string; highlightId: string } };

export const refOf = (params: { id: string; position: string }) => {
  const position = Number(params.position);
  const valid = Number.isInteger(position) && position >= 0;
  return { sessionId: params.id, position: valid ? position : -1 };
};

/** A learner's own highlights, struck-out options, marks and reports on a session item. */
export function registerStudyToolRoutes(
  app: FastifyInstance,
  deps: StudyDeps,
  requireActor: RequireActor,
) {
  const item = '/api/study/sessions/:id/items/:position';
  app.get<{ Params: { id: string } }>('/api/study/sessions/:id/map', async (request) =>
    sessionMap(deps, await requireActor(request), request.params.id),
  );
  app.get<ItemParams>(`${item}/highlights`, async (request) =>
    listHighlights(deps, await requireActor(request), refOf(request.params)),
  );
  app.post<ItemParams>(`${item}/highlights`, async (request, reply) => {
    const actor = await requireActor(request);
    const highlight = parseInput(NewHighlightRequest, request.body);
    return reply
      .status(201)
      .send(await addHighlight(deps, actor, refOf(request.params), highlight));
  });
  app.patch<HighlightParams>(`${item}/highlights/:highlightId`, async (request) => {
    const change = parseInput(HighlightChangeRequest, request.body);
    const { highlightId } = request.params;
    return changeHighlight(
      deps,
      await requireActor(request),
      refOf(request.params),
      highlightId,
      change,
    );
  });
  app.delete<HighlightParams>(`${item}/highlights/:highlightId`, async (request, reply) => {
    const actor = await requireActor(request);
    await removeHighlight(deps, actor, refOf(request.params), request.params.highlightId);
    return reply.status(204).send();
  });
  app.put<ItemParams>(`${item}/mark`, async (request) => {
    const mark = parseInput(MarkRequest, request.body);
    return markItem(deps, await requireActor(request), refOf(request.params), mark);
  });
  app.post<ItemParams>(`${item}/report`, async (request, reply) => {
    const report = parseInput(ReportRequest, request.body);
    await reportItem(deps, await requireActor(request), refOf(request.params), report);
    return reply.status(204).send();
  });
  app.put<ItemParams>(`${item}/eliminated`, async (request) => {
    const { letters } = parseInput(EliminatedRequest, request.body);
    return setEliminated(deps, await requireActor(request), refOf(request.params), letters);
  });
}
