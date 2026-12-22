import type { FastifyInstance } from 'fastify';
import {
  AcceptInviteRequest,
  BooksRequest,
  type BooksResponse,
  CreateInviteRequest,
  type InviteListResponse,
} from '../../../../contracts/study-invites.js';
import type { NotesResponse } from '../../../../contracts/review.js';
import type { ItemResponse } from '../../../../contracts/study.js';
import { sendPng } from '../../../platform/http/send-png.js';
import { parseInput } from '../../../platform/http/validate.js';
import type { RequireActor } from '../../identity/index.js';
import type { StudyDeps } from '../use-cases/deps.js';
import { answerInvite, createInvite, listInvites, revokeInvite } from '../use-cases/invites.js';
import { sessionPicture } from '../use-cases/session-pictures.js';
import {
  sharedQuestion,
  sharedQuestionNotes,
  sharedQuestionPicture,
} from '../use-cases/shared-question.js';
import { books } from '../use-cases/sessions.js';

type IdParams = { Params: { id: string } };
type SharedParams = { Params: { bankId: string; id: string } };

/** One question of a library shared with the learner, read-only, and its pictures (M43). */
function registerSharedQuestionRoutes(
  app: FastifyInstance,
  deps: StudyDeps,
  requireActor: RequireActor,
) {
  const path = '/api/study/shared/:bankId/questions/:id';
  app.get<SharedParams>(path, async (request): Promise<ItemResponse> => {
    const { bankId, id: questionId } = request.params;
    return sharedQuestion(deps, await requireActor(request), { bankId, questionId });
  });
  app.get<SharedParams>(`${path}/notes`, async (request): Promise<NotesResponse> => {
    const { bankId, id: questionId } = request.params;
    return sharedQuestionNotes(deps, await requireActor(request), { bankId, questionId });
  });
  app.get<{ Params: SharedParams['Params'] & { mediaId: string } }>(
    `${path}/pictures/:mediaId`,
    async (request, reply) => {
      const { bankId, id: questionId, mediaId } = request.params;
      const actor = await requireActor(request);
      return sendPng(
        reply,
        await sharedQuestionPicture(deps, actor, { bankId, questionId }, mediaId),
      );
    },
  );
}

/** Shared study libraries (M43, DEC-51): invitations, and the pictures of a session. */
export function registerInviteRoutes(
  app: FastifyInstance,
  deps: StudyDeps,
  requireActor: RequireActor,
) {
  app.get('/api/study/invites', async (request): Promise<InviteListResponse> =>
    listInvites(deps, await requireActor(request)),
  );
  app.post('/api/study/invites', async (request, reply) => {
    const actor = await requireActor(request);
    const created = await createInvite(deps, actor, parseInput(CreateInviteRequest, request.body));
    return reply.code(201).send(created);
  });
  app.post<IdParams>('/api/study/invites/:id/accept', async (request, reply) => {
    const { code } = parseInput(AcceptInviteRequest, request.body);
    await answerInvite(deps, await requireActor(request), request.params.id, {
      accept: true,
      code,
    });
    return reply.code(204).send();
  });
  app.post<IdParams>('/api/study/invites/:id/decline', async (request, reply) => {
    await answerInvite(deps, await requireActor(request), request.params.id, { accept: false });
    return reply.code(204).send();
  });
  app.post<IdParams>('/api/study/invites/:id/revoke', async (request, reply) => {
    await revokeInvite(deps, await requireActor(request), request.params.id);
    return reply.code(204).send();
  });
  app.post('/api/study/books', async (request): Promise<BooksResponse> => {
    const actor = await requireActor(request);
    return books(deps, actor, parseInput(BooksRequest, request.body).bankIds);
  });
  app.get<{ Params: { id: string; mediaId: string } }>(
    '/api/study/sessions/:id/pictures/:mediaId',
    async (request, reply) => {
      const actor = await requireActor(request);
      const { id, mediaId } = request.params;
      return sendPng(reply, await sessionPicture(deps, actor, id, mediaId));
    },
  );
  registerSharedQuestionRoutes(app, deps, requireActor);
}
