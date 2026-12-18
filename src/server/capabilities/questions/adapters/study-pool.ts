import type { Db } from '../../../platform/db/index.js';
import { isMetadataTag } from '../../../../contracts/medical-systems.js';
import type { PlacedPictures } from '../../exam-rules/index.js';
import { exactKey, sameAnsweredKey } from '../domain/similarity.js';
import { tagNamesOf } from './library-choices.js';
import { placedPicturesOf } from './placed-pictures.js';

/** Where a study session draws from (FR-12-001, FR-03-006); empty lists mean "any". */
export interface PoolFilter {
  bankIds: readonly string[];
  chapterIds?: readonly string[] | undefined;
  topicIds?: readonly string[] | undefined;
  sourceIds?: readonly string[] | undefined;
  tagIds?: readonly string[] | undefined;
  /** Systems (M42): any of these tags, and one of `tagIds` too when both are given. */
  systemTagIds?: readonly string[] | undefined;
  /** Only questions with no medical tag: exam, year and source tags aside (M42). */
  untaggedOnly?: boolean | undefined;
  flaggedOnly?: boolean | undefined;
  favoritesOnly?: boolean | undefined;
  /** Whose flags and favourites filter (M43): the person studying, the owner when omitted. */
  markOwnerId?: string | undefined;
}

type Option = { letter: string; label: string; text: string };

/** One studiable question: what a session snapshots, and its key for same-question checks. */
export interface PoolQuestion {
  id: string;
  bankId: string;
  chapterId: string | null;
  topicId: string | null;
  stem: string;
  options: Option[];
  answers: string[];
  multiSelect: boolean;
  explanation: string | null;
  version: number;
  /** Shown to the owner before the reveal: the question's own and any unplaced pictures. */
  pictureIds: string[];
  /** Every picture by placement, with the shared case (M34). */
  placed: PlacedPictures;
  exactKey: string;
  /**
   * The same question kept in another source (M42): its text, options and key alike, and no
   * picture or shared case that could make it differ. Null when it may differ: never shared.
   */
  sameAs: string | null;
  /** Its book, year, page and number (M42). */
  provenance: { source: string; year: number | null; page: number; number: number };
}

const NO_PICTURES: PlacedPictures = { question: [], options: {}, explanation: [], case: null };

/** Whether a question shows any picture: on itself, its options or its explanation. */
const hasPictures = (placed: PlacedPictures | undefined) =>
  !!placed &&
  (placed.question.length > 0 ||
    placed.explanation.length > 0 ||
    Object.values(placed.options).some((ids) => ids.length > 0));

const some = (list: readonly string[] | undefined): list is readonly string[] =>
  list !== undefined && list.length > 0;

type PoolQuery = ReturnType<typeof baseQuery>;

/** Questions with one of these tags. */
const tagged = (query: PoolQuery, tags: readonly string[]) =>
  query.where((eb) =>
    eb.exists(
      eb
        .selectFrom('question_tag as t')
        .select('t.tag_id')
        .whereRef('t.question_id', '=', 'q.id')
        .where('t.tag_id', 'in', tags),
    ),
  );

/** The owner's exam, year and source tags: metadata, not medical labels (M42). */
async function metadataTagIds(db: Db, ownerId: string) {
  const tags = await db
    .selectFrom('tag')
    .select(['id', 'name'])
    .where('owner_id', '=', ownerId)
    .execute();
  return tags.filter((tag) => isMetadataTag(tag.name)).map((tag) => tag.id);
}

/** Topics, systems (each any of, both together) and the medically unclassified (M42). */
function byTags(query: PoolQuery, filter: PoolFilter, metadata: readonly string[]) {
  let found = query;
  if (some(filter.tagIds)) found = tagged(found, filter.tagIds);
  if (some(filter.systemTagIds)) found = tagged(found, filter.systemTagIds);
  if (filter.untaggedOnly)
    found = found.where((eb) => {
      let medical = eb
        .selectFrom('question_tag as u')
        .select('u.tag_id')
        .whereRef('u.question_id', '=', 'q.id');
      if (metadata.length > 0) medical = medical.where('u.tag_id', 'not in', metadata);
      return eb.not(eb.exists(medical));
    });
  return found;
}

function baseQuery(db: Db, ownerId: string, markOwnerId = ownerId) {
  return db
    .selectFrom('question as q')
    .innerJoin('source as s', 's.id', 'q.source_id')
    .leftJoin('question_mark as m', (j) =>
      j.onRef('m.question_id', '=', 'q.id').on('m.owner_id', '=', markOwnerId),
    )
    .select([
      'q.id',
      'q.bank_id',
      'q.chapter_id',
      'q.topic_id',
      'q.stem',
      'q.options',
      'q.answer_letters',
      'q.multi_select',
      'q.explanation',
      'q.version',
      'q.case_id',
      'q.source_page',
      'q.source_number',
      's.file_name',
      's.edition_year',
    ])
    .where('q.owner_id', '=', ownerId)
    .where('q.status', '=', 'eligible');
}

function poolQuery(db: Db, ownerId: string, filter: PoolFilter, metadata: readonly string[] = []) {
  let query = baseQuery(db, ownerId, filter.markOwnerId).where('q.bank_id', 'in', filter.bankIds);
  if (some(filter.chapterIds)) query = query.where('q.chapter_id', 'in', filter.chapterIds);
  if (some(filter.topicIds)) query = query.where('q.topic_id', 'in', filter.topicIds);
  if (some(filter.sourceIds)) query = query.where('q.source_id', 'in', filter.sourceIds);
  if (filter.flaggedOnly) query = query.where('m.flagged', '=', true);
  if (filter.favoritesOnly) query = query.where('m.favorite', '=', true);
  return byTags(query, filter, metadata).orderBy('q.created_at').orderBy('q.source_seq');
}

type PoolRow = Awaited<ReturnType<ReturnType<typeof poolQuery>['execute']>>[number];

/** Rows as studiable questions, with their pictures. */
async function asPool(db: Db, ownerId: string, rows: PoolRow[]): Promise<PoolQuestion[]> {
  const pictures = await placedPicturesOf(db, ownerId, rows);
  return rows.map((row) => {
    const options = row.options as Option[];
    const placed = pictures.get(row.id)?.placed ?? NO_PICTURES;
    return {
      id: row.id,
      bankId: row.bank_id,
      chapterId: row.chapter_id,
      topicId: row.topic_id,
      stem: row.stem,
      options,
      answers: row.answer_letters,
      multiSelect: row.multi_select,
      explanation: row.explanation,
      version: row.version,
      pictureIds: pictures.get(row.id)?.shown ?? [],
      placed,
      exactKey: exactKey({ id: row.id, stem: row.stem, options }),
      sameAs: sameAnsweredKey(
        { id: row.id, stem: row.stem, options, answers: row.answer_letters },
        row.case_id !== null || hasPictures(placed),
      ),
      provenance: {
        source: row.file_name.replace(/\.pdf$/i, ''),
        year: row.edition_year,
        page: row.source_page,
        number: row.source_number,
      },
    };
  });
}

/**
 * The owner's eligible questions in the chosen banks, chapters, topics, sources, tags and marks
 * (only `eligible` ones are ever studied, FR-11-002), each ready to snapshot.
 */
export async function studyPool(
  db: Db,
  ownerId: string,
  filter: PoolFilter,
): Promise<PoolQuestion[]> {
  if (filter.bankIds.length === 0) return [];
  const metadata = filter.untaggedOnly ? await metadataTagIds(db, ownerId) : [];
  return asPool(db, ownerId, await poolQuery(db, ownerId, filter, metadata).execute());
}

/**
 * The same-question key of each of the owner's listed questions (M42), in any bank: how a
 * question answered from one source is known when its copy comes from another. Only eligible
 * questions with a key are listed.
 */
export async function sameAsOf(db: Db, ownerId: string, ids: readonly string[]) {
  if (ids.length === 0) return new Map<string, string>();
  const rows = await baseQuery(db, ownerId).where('q.id', 'in', ids).execute();
  const keys = (await asPool(db, ownerId, rows)).flatMap((q) =>
    q.sameAs ? [[q.id, q.sameAs] as const] : [],
  );
  return new Map(keys);
}

/**
 * What the scope holds to filter by (M42): each medical tag's number of eligible questions in
 * the chosen banks and sources (the tag choices themselves aside), and how many have none; exam,
 * year and source tags are not offered (the books and years cover them).
 */
export async function facetsOf(db: Db, ownerId: string, filter: PoolFilter) {
  if (filter.bankIds.length === 0) return { tags: [], untagged: 0 };
  const scope = { ...filter, tagIds: [], systemTagIds: [], untaggedOnly: false };
  const ids = (await poolQuery(db, ownerId, scope).execute()).map((row) => row.id);
  if (ids.length === 0) return { tags: [], untagged: 0 };
  const metadata = new Set(await metadataTagIds(db, ownerId));
  const rows = (
    await db
      .selectFrom('question_tag')
      .select(['tag_id', 'question_id'])
      .where('question_id', 'in', ids)
      .execute()
  ).filter((row) => !metadata.has(row.tag_id));
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.tag_id, (counts.get(row.tag_id) ?? 0) + 1);
  const tagged = new Set(rows.map((row) => row.question_id));
  const names = await tagNamesOf(db, ownerId, [...counts.keys()]);
  return {
    tags: [...counts].map(([id, questions]) => ({ id, name: names.get(id) ?? '', questions })),
    untagged: ids.length - tagged.size,
  };
}

type Mark = { flagged?: boolean | undefined; favorite?: boolean | undefined };

/** Only the marks the request names change; the other one stays as it was. */
const namedMarks = (mark: Mark) => ({
  ...(mark.flagged !== undefined ? { flagged: mark.flagged } : {}),
  ...(mark.favorite !== undefined ? { favorite: mark.favorite } : {}),
});

const setMark = (db: Db, ownerId: string, questionId: string, mark: Mark, now: Date) =>
  db
    .insertInto('question_mark')
    .values({
      owner_id: ownerId,
      question_id: questionId,
      flagged: mark.flagged ?? false,
      favorite: mark.favorite ?? false,
      updated_at: now,
    })
    .onConflict((c) =>
      c.columns(['owner_id', 'question_id']).doUpdateSet({ ...namedMarks(mark), updated_at: now }),
    )
    .execute();

/** The owner's flag and favourite on questions (FR-12-007); none set reads as false. */
export function createMarkRepository(db: Db) {
  return {
    setMark: (ownerId: string, questionId: string, mark: Mark, now: Date) =>
      setMark(db, ownerId, questionId, mark, now),
    marksOf: (ownerId: string, questionIds: readonly string[]) =>
      questionIds.length === 0
        ? Promise.resolve([])
        : db
            .selectFrom('question_mark')
            .selectAll()
            .where('owner_id', '=', ownerId)
            .where('question_id', 'in', questionIds)
            .execute(),
  };
}
