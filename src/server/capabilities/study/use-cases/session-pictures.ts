import { notFound } from '../../../platform/errors/index.js';
import { isId } from '../../../platform/ids.js';
import { mayServePicture, type Snapshot } from '../../exam-rules/index.js';
import type { Actor } from '../../identity/index.js';
import { audienceOf, solutionShown } from '../domain/session-view.js';
import type { StudyDeps } from './deps.js';
import { ownedSession } from './sessions.js';

/**
 * A picture of one of the learner's sessions (M43): only where that session shows it now, read
 * from the library the session studied. Any other picture is the neutral not-found.
 */
export async function sessionPicture(deps: StudyDeps, actor: Actor, id: string, mediaId: string) {
  const session = await ownedSession(deps, actor, id);
  if (!isId(mediaId)) throw notFound();
  const items = await deps.sessions.itemsOf(actor.accountId, session.id);
  const audience = audienceOf(session);
  const shown = items.some((item) =>
    mayServePicture(item.snapshot as Snapshot, mediaId, audience, solutionShown(session, item)),
  );
  const library = session.library_owner_id ?? actor.accountId;
  const media = shown ? await deps.questions.findMedia(library, mediaId) : null;
  if (!media) throw notFound();
  return deps.pathOf(media.blob_key);
}
