import type { FastifyInstance } from 'fastify';
import {
  CreateTagRequest,
  MergeTagRequest,
  TagQuestionsRequest,
  UpdateTagRequest,
  type TagCountsResponse,
  type TagListResponse,
} from '../../../../contracts/library.js';
import { parseInput } from '../../../platform/http/validate.js';
import type { RequireActor } from '../../identity/index.js';
import type { LibraryDeps } from '../use-cases/banks.js';
import {
  assignTag,
  createTag,
  deleteTag,
  listTags,
  mergeTag,
  tagCounts,
  updateTag,
} from '../use-cases/tags.js';

type IdParams = { Params: { id: string } };

/** Account-wide classifications (FR-11-004, M51): level, parents, other names, by hand. */
export function registerTagRoutes(
  app: FastifyInstance,
  deps: LibraryDeps,
  requireActor: RequireActor,
) {
  app.get('/api/tags', async (request): Promise<TagListResponse> => {
    const actor = await requireActor(request);
    return { tags: await listTags(deps, actor) };
  });

  app.get('/api/tags/counts', async (request): Promise<TagCountsResponse> =>
    tagCounts(deps, await requireActor(request)),
  );

  app.post('/api/tags', async (request, reply) => {
    const actor = await requireActor(request);
    const input = parseInput(CreateTagRequest, request.body);
    return reply.status(201).send(await createTag(deps, actor, input));
  });

  app.patch<IdParams>('/api/tags/:id', async (request, reply) => {
    const actor = await requireActor(request);
    await updateTag(deps, actor, request.params.id, parseInput(UpdateTagRequest, request.body));
    return reply.status(204).send();
  });

  app.delete<IdParams>('/api/tags/:id', async (request, reply) => {
    const actor = await requireActor(request);
    await deleteTag(deps, actor, request.params.id);
    return reply.status(204).send();
  });

  app.post<IdParams>('/api/tags/:id/merge', async (request, reply) => {
    const actor = await requireActor(request);
    const { intoId } = parseInput(MergeTagRequest, request.body);
    await mergeTag(deps, actor, request.params.id, intoId);
    return reply.status(204).send();
  });

  app.post<IdParams>('/api/tags/:id/questions', async (request) => {
    const actor = await requireActor(request);
    const change = parseInput(TagQuestionsRequest, request.body);
    return assignTag(deps, actor, request.params.id, change);
  });
}
