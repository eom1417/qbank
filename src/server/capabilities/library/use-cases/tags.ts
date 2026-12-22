import type {
  CreateTagRequest,
  TagQuestionsRequest,
  TagResponse,
  UpdateTagRequest,
} from '../../../../contracts/library.js';
import { AppError } from '../../../platform/errors/index.js';
import type { Actor } from '../../identity/index.js';
import { createsCycle } from '../domain/taxonomy.js';
import type { LibraryDeps } from './banks.js';
import { orNotFound, ownedRef } from './taxonomy.js';

// The account's classifications (FR-11-004, M51): the owner creates, names, places, merges and
// assigns them by hand, no AI needed. A question is never deleted with its classification.

const nameTaken = () => new AppError('name_taken', { name: 'taken' });
const badParents = () => new AppError('validation_failed', { parentIds: 'invalid_value' });

export const listTags = (deps: LibraryDeps, actor: Actor) => deps.tags.list(actor.accountId);

/** Each classification's number of questions and the unclassified ones (S-09). */
export const tagCounts = (deps: LibraryDeps, actor: Actor) => deps.tags.counts(actor.accountId);

/** Parents must be the owner's own classifications, never the tag itself or below it. */
async function checkParents(
  deps: LibraryDeps,
  actor: Actor,
  id: string,
  parentIds: readonly string[] | undefined,
) {
  if (!parentIds || parentIds.length === 0) return;
  const tags = await deps.tags.list(actor.accountId);
  const known = new Set(tags.map((tag) => tag.id));
  if (!parentIds.every((parent) => known.has(parent)) || createsCycle(tags, id, parentIds))
    throw badParents();
}

export async function createTag(
  deps: LibraryDeps,
  actor: Actor,
  input: CreateTagRequest,
): Promise<TagResponse> {
  const id = deps.newId();
  await checkParents(deps, actor, id, input.parentIds);
  const kind = input.kind ?? null;
  const outcome = await deps.tags.insert({
    id,
    name: input.name,
    kind,
    ownerId: actor.accountId,
    createdAt: deps.clock.now(),
  });
  if (outcome === 'name_taken') throw nameTaken();
  const parentIds = [...(input.parentIds ?? [])];
  if (parentIds.length > 0) await deps.tags.update(ownedRef(actor, id), { parentIds });
  return { id, name: input.name, kind, parentIds, aliases: [] };
}

export async function updateTag(
  deps: LibraryDeps,
  actor: Actor,
  id: string,
  changes: UpdateTagRequest,
) {
  const ref = ownedRef(actor, id);
  await checkParents(deps, actor, id, changes.parentIds);
  const outcome = await deps.tags.update(ref, changes);
  if (outcome === 'name_taken') throw nameTaken();
  orNotFound(outcome === 'updated');
}

export async function deleteTag(deps: LibraryDeps, actor: Actor, id: string) {
  orNotFound(await deps.tags.delete(ownedRef(actor, id)));
}

/** Merges `id` into `intoId`, both the owner's and different; the questions keep their links. */
export async function mergeTag(deps: LibraryDeps, actor: Actor, id: string, intoId: string) {
  const ref = ownedRef(actor, id);
  const tags = await deps.tags.list(actor.accountId);
  if (id === intoId || !tags.some((tag) => tag.id === intoId)) orNotFound(false);
  orNotFound(await deps.tags.merge(ref.ownerId, ref.id, intoId));
}

/** Adds the classification to the owner's chosen questions, or removes it, in one step. */
export async function assignTag(
  deps: LibraryDeps,
  actor: Actor,
  id: string,
  change: TagQuestionsRequest,
) {
  const ref = ownedRef(actor, id);
  const tags = await deps.tags.list(actor.accountId);
  orNotFound(tags.some((tag) => tag.id === ref.id));
  return deps.tags.assign(ref.ownerId, ref.id, {
    add: change.add ?? [],
    remove: change.remove ?? [],
  });
}
