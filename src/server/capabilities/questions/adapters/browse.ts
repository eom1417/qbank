import type { Db } from '../../../platform/db/index.js';
import { textMatch } from './search.js';
import { poolQuery, type PoolFilter, type QuestionStatus } from './study-pool.js';
import { medicalTagsOf, metadataTagIds } from './tag-placement.js';

/**
 * What the question browser narrows by (S-07): a study scope's place filters over the chosen
 * statuses, plus words and the owner's notes. Every filter stays in the account.
 */
interface BrowseFilter extends PoolFilter {
  statuses: readonly QuestionStatus[];
  text?: string | undefined;
  noted?: boolean | undefined;
  /** Whose notes `noted` reads (M43): the person browsing, the owner when omitted. */
  noteOwnerId?: string | undefined;
}

/** One match, lightly: what sorting and the history filter need. */
interface BrowseKey {
  id: string;
  status: QuestionStatus;
  number: number;
  book: string;
  year: number | null;
}

const bookName = (fileName: string) => fileName.replace(/\.pdf$/i, '');

/** Every matching question of the owner's, in the pool's order (no page applied here). */
async function browseKeys(db: Db, ownerId: string, filter: BrowseFilter) {
  const metadata = filter.untaggedOnly ? await metadataTagIds(db, ownerId) : [];
  const text = filter.text?.trim() ?? '';
  let query = poolQuery(db, ownerId, filter, metadata)
    .clearSelect()
    .select(['q.id', 'q.status', 'q.source_number', 's.file_name', 's.edition_year']);
  if (text)
    query = query.where((eb) =>
      /^\d{1,6}$/.test(text)
        ? eb.or([textMatch(eb, text), eb('q.source_number', '=', Number(text))])
        : textMatch(eb, text),
    );
  if (filter.noted)
    query = query.where((eb) =>
      eb.exists(
        eb
          .selectFrom('question_note as n')
          .select('n.id')
          .whereRef('n.question_id', '=', 'q.id')
          .where('n.owner_id', '=', filter.noteOwnerId ?? ownerId),
      ),
    );
  const rows = await query.execute();
  return rows.map((row): BrowseKey => ({
    id: row.id,
    status: row.status as QuestionStatus,
    number: row.source_number,
    book: bookName(row.file_name),
    year: row.edition_year,
  }));
}

/** The questions with a note of the owner's. */
async function notedOf(db: Db, ownerId: string, ids: readonly string[]) {
  const rows = await db
    .selectFrom('question_note')
    .select('question_id')
    .distinct()
    .where('owner_id', '=', ownerId)
    .where('question_id', 'in', [...ids])
    .execute();
  return new Set(rows.map((row) => row.question_id));
}

/**
 * One shown page's questions of the owner's library: excerpt, place, classifications, and the
 * reader's own marks and notes (the owner, or a learner invited to it, M43).
 */
async function browseDetails(db: Db, ownerId: string, ids: readonly string[], readerId = ownerId) {
  if (ids.length === 0) return [];
  const [rows, tags, noted] = await Promise.all([
    db
      .selectFrom('question as q')
      .leftJoin('question_mark as m', (j) =>
        j.onRef('m.question_id', '=', 'q.id').on('m.owner_id', '=', readerId),
      )
      .select(['q.id', 'q.bank_id', 'q.stem', 'q.source_page', 'm.flagged', 'm.favorite'])
      .where('q.owner_id', '=', ownerId)
      .where('q.id', 'in', [...ids])
      .execute(),
    medicalTagsOf(db, ownerId, ids),
    notedOf(db, readerId, ids),
  ]);
  return rows.map((row) => ({
    id: row.id,
    bankId: row.bank_id,
    excerpt: row.stem.slice(0, 200),
    page: row.source_page,
    tagIds: tags.get(row.id) ?? [],
    flagged: row.flagged === true,
    favorite: row.favorite === true,
    noted: noted.has(row.id),
  }));
}

/** The question browser's reads on one database. */
export const createBrowse = (db: Db) => ({
  browseKeys: (ownerId: string, filter: BrowseFilter) => browseKeys(db, ownerId, filter),
  browseDetails: (ownerId: string, ids: readonly string[], readerId?: string) =>
    browseDetails(db, ownerId, ids, readerId),
});
