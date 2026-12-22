import type { FastifyInstance } from 'fastify';
import { NoteRequest, type NotesResponse } from '../../../../contracts/review.js';
import { parseInput } from '../../../platform/http/validate.js';
import type { RequireActor } from '../../identity/index.js';
import type { StudyDeps } from '../use-cases/deps.js';
import {
  addItemNote,
  changeItemNote,
  listItemNotes,
  removeItemNote,
} from '../use-cases/item-notes.js';
import { refOf } from './study-tools-routes.js';

type ItemParams = { Params: { id: string; position: string } };
type NoteParams = { Params: { id: string; position: string; noteId: string } };

/** The account's own private notes on a session item's question, owner or invited (BE-1). */
export function registerItemNoteRoutes(
  app: FastifyInstance,
  deps: StudyDeps,
  requireActor: RequireActor,
) {
  const notes = '/api/study/sessions/:id/items/:position/notes';
  app.get<ItemParams>(notes, async (request): Promise<NotesResponse> =>
    listItemNotes(deps, await requireActor(request), refOf(request.params)),
  );
  app.post<ItemParams>(notes, async (request, reply) => {
    const actor = await requireActor(request);
    const note = parseInput(NoteRequest, request.body);
    return reply.status(201).send(await addItemNote(deps, actor, refOf(request.params), note));
  });
  app.put<NoteParams>(`${notes}/:noteId`, async (request): Promise<NotesResponse> => {
    const actor = await requireActor(request);
    const note = parseInput(NoteRequest, request.body);
    const target = { ...refOf(request.params), noteId: request.params.noteId };
    return changeItemNote(deps, actor, target, note);
  });
  app.delete<NoteParams>(`${notes}/:noteId`, async (request, reply) => {
    const actor = await requireActor(request);
    const target = { ...refOf(request.params), noteId: request.params.noteId };
    await removeItemNote(deps, actor, target);
    return reply.status(204).send();
  });
}
