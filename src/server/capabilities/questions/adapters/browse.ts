import type { Db } from '../../../platform/db/index.js';
import { textMatch } from './search.js';
import { poolQuery, type PoolFilter, type QuestionStatus } from './study-pool.js';
import { metadataTagIds } from './tag-placement.js';

/**
 * What the question browser narrows by (S-07): a study scope's place filters over the chosen
 * statuses, plus words and the owner's notes. Every filter stays in the account.
 */
interface BrowseFilter extends PoolFilter {
  statuses: readonly QuestionStatus[];
  text?: string | undefined;
  noted?: boolean | undefined;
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
          .where('n.owner_id', '=', ownerId),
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

/** Each question's own classifications, exam, year and source tags aside (M42). */
async function tagsOf(db: Db, ownerId: string, ids: readonly string[]) {
  const metadata = new Set(await metadataTagIds(db, ownerId));
  const rows = await db
    .selectFrom('question_tag')
    .select(['question_id', 'tag_id'])
    .where('question_id', 'in', [...ids])
    .execute();
  const tags = new Map<string, string[]>();
  for (const row of rows)
    if (!metadata.has(row.tag_id))
      tags.set(row.question_id, [...(tags.get(row.question_id) ?? []), row.tag_id]);
  return tags;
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

/** One shown page's questions: excerpt, place, classifications, the owner's marks and notes. */
async function browseDetails(db: Db, ownerId: string, ids: readonly string[]) {
  if (ids.length === 0) return [];
  const [rows, tags, noted] = await Promise.all([
    db
      .selectFrom('question as q')
      .leftJoin('question_mark as m', (j) =>
        j.onRef('m.question_id', '=', 'q.id').on('m.owner_id', '=', ownerId),
      )
      .select(['q.id', 'q.bank_id', 'q.stem', 'q.source_page', 'm.flagged', 'm.favorite'])
      .where('q.owner_id', '=', ownerId)
      .where('q.id', 'in', [...ids])
      .execute(),
    tagsOf(db, ownerId, ids),
    notedOf(db, ownerId, ids),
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
  browseDetails: (ownerId: string, ids: readonly string[]) => browseDetails(db, ownerId, ids),
});
