import type { Db } from '../../../platform/db/index.js';
import { recordVersion } from './question-repository.js';
import type { Place } from './question-writes.js';

// M50, DEC-54 §12: "Read the book again" never hides a valid question. Of the source's questions
// its reading did not find again, on pages where it did find questions:
// - a held fragment the owner never touched is set aside (archived, `not_in_reread`, a version
//   recorded, its pictures kept): restorable, and back as soon as a later reading finds it;
// - a ready question stays ready and only says it was not found again (`not_found_again`);
// - anything the owner touched stays exactly as it is.

/** Tables where a question carries the owner's own work: study, notes, marks, channel answers. */
const WORK = ['study_item', 'question_note', 'question_mark', 'channel_delivery'] as const;

/** The reading's result: the ids it wrote, and the pages where it found questions. */
export interface Reread {
  found: readonly string[];
  pages: readonly number[];
}

/** The source's untouched questions on `pages` that the reading did not write. */
function untouchedUnread(db: Db, place: Place, read: Reread) {
  let query = db
    .selectFrom('question')
    .select(['id', 'status', 'review_reasons'])
    .where('owner_id', '=', place.ownerId)
    .where('source_id', '=', place.sourceId)
    .where('copied_from', 'is', null)
    .where('status', 'not in', ['excluded', 'archived'])
    .where('source_page', 'in', [...read.pages])
    .where('owner_edited_at', 'is', null)
    .where('ai_answer_accepted_at', 'is', null)
    .where('answer_provenance', '!=', 'manual')
    .where('deferred_at', 'is', null);
  if (read.found.length > 0) query = query.where('id', 'not in', [...read.found]);
  for (const table of WORK)
    query = query.where(({ not, exists, selectFrom }) =>
      not(
        exists(selectFrom(table).select('question_id').whereRef('question_id', '=', 'question.id')),
      ),
    );
  return query.execute();
}

type Unread = Awaited<ReturnType<typeof untouchedUnread>>[number];

const notFoundAgain = (db: Db, row: Unread, now: Date) =>
  db
    .updateTable('question')
    .set({
      review_reasons: [...new Set([...row.review_reasons, 'not_found_again'])],
      updated_at: now,
    })
    .where('id', '=', row.id)
    .execute();

async function setAside(db: Db, row: Unread, now: Date) {
  await db
    .updateTable('question')
    .set({ status: 'archived', review_reasons: ['not_in_reread'], updated_at: now })
    .where('id', '=', row.id)
    .execute();
  await recordVersion(db, row.id, 'reread_set_aside', now);
}

/** Settles what a reread did not find again; returns how many questions it set aside. */
export async function setAsideUnread(db: Db, place: Place, read: Reread, now: Date) {
  if (read.pages.length === 0 || read.found.length === 0) return 0;
  const rows = await untouchedUnread(db, place, read);
  let aside = 0;
  for (const row of rows) {
    if (row.status === 'eligible') await notFoundAgain(db, row, now);
    else {
      await setAside(db, row, now);
      aside += 1;
    }
  }
  return aside;
}
