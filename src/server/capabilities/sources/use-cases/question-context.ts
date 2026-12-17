import { readFile } from 'node:fs/promises';
import type { QuestionRow } from '../../questions/index.js';
import type { SourcesDeps } from './deps.js';
import type { SeenWith } from './triage-work.js';

/**
 * The AI host takes one image with a request: a question with more pictures cannot be shown in
 * full, so it stays unverified instead of being judged on part of what it shows.
 */
const MOST_PICTURES = 1;

type ContextDeps = Pick<SourcesDeps, 'questions' | 'blobs'>;

/** The ids of the pictures a student sees before the reveal: the question's, its options', the case's. */
function shownIds(
  own: Awaited<ReturnType<ContextDeps['questions']['placedPicturesOf']>>,
  id: string,
) {
  const pictures = own.get(id);
  if (!pictures) return [];
  return [
    ...(pictures.placed.case?.pictureIds ?? []),
    ...pictures.shown,
    ...Object.values(pictures.placed.options).flat(),
  ];
}

/** One picture's PNG as base64; null when its file is gone. */
async function pictureOf(deps: ContextDeps, ownerId: string, mediaId: string) {
  const media = await deps.questions.findMedia(ownerId, mediaId);
  if (!media) return null;
  return readFile(deps.blobs.pathOf(media.blob_key)).then(
    (bytes) => bytes.toString('base64'),
    () => null,
  );
}

/** One question's case and pictures; 'missing' when a part it needs cannot be shown. */
async function contextOf(
  deps: ContextDeps,
  row: QuestionRow,
  ids: readonly string[],
  caseText: string | null,
): Promise<SeenWith | 'missing'> {
  if ((row.case_id && !caseText) || ids.length > MOST_PICTURES) return 'missing';
  const pictures = await Promise.all(ids.map((id) => pictureOf(deps, row.owner_id, id)));
  if (pictures.some((picture) => picture === null)) return 'missing';
  return { case: caseText, pictures: pictures as string[] };
}

/**
 * What the solvers see of each question besides its text (A2): its shared case and every picture
 * shown before the reveal, never the explanation or its pictures. A question whose case or
 * picture cannot be shown is 'missing': it is not verified from its words alone.
 */
export async function contextsOf(
  deps: ContextDeps,
  ownerId: string,
  rows: readonly QuestionRow[],
): Promise<Map<string, SeenWith | 'missing'>> {
  const placed = await deps.questions.placedPicturesOf(
    ownerId,
    rows.map((row) => row.id),
  );
  const contexts = new Map<string, SeenWith | 'missing'>();
  for (const row of rows) {
    const ids = shownIds(placed, row.id);
    const caseText = placed.get(row.id)?.placed.case?.text ?? null;
    if (!row.case_id && ids.length === 0) continue;
    contexts.set(row.id, await contextOf(deps, row, ids, caseText));
  }
  return contexts;
}
