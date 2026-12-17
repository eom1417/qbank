// DEC-50: no permanent exemption for legacy AI-only answers. An answer the AI settled before
// DEC-33 (`ai_verified`), or a mark the AI alone read but stored as `source`, becomes what it is:
// a suggestion the user has not accepted. Nothing is approved and nothing is deleted. Each
// question first keeps its exact state as a version (`legacy_before`), then its new state
// (`legacy_reclassify`); `down` restores the kept state unless the user changed it since.
// Idempotent: a reclassified answer no longer matches. Immutable once applied.
import { sql, type Kysely } from 'kysely';

const LEGACY = sql`ai_answer_accepted_at is null and (answer_provenance = 'ai_verified'
  or (answer_provenance = 'source' and answer_evidence in ('ai_mark', 'ai_read')))`;

/** The same fields a question version keeps (FR-11-006), read from the row itself. */
const SNAPSHOT = sql`jsonb_build_object('kind', q.kind, 'stem', q.stem, 'options', q.options,
  'answer_letters', q.answer_letters, 'answer_provenance', q.answer_provenance,
  'answer_evidence', q.answer_evidence, 'explanation', q.explanation,
  'multi_select', q.multi_select, 'chapter_id', q.chapter_id, 'topic_id', q.topic_id,
  'status', q.status, 'review_reasons', q.review_reasons, 'update_note', q.update_note)`;

/** The next free version of each question: its own counter or its newest kept version. */
const NEXT = sql`greatest(q.version, coalesce((select max(v.version) from question_version v
  where v.question_id = q.id), 0)) + 1`;

/** The question's current version is the one kept with this origin. */
const atVersion = (origin: string) => sql`exists (select 1 from question_version r
  where r.question_id = q.id and r.version = q.version and r.origin = ${origin})`;

async function keepVersion(db: Kysely<unknown>, origin: string, where: ReturnType<typeof sql>) {
  await sql`insert into question_version (question_id, version, owner_id, snapshot, origin, created_at)
    select q.id, ${NEXT}, q.owner_id, ${SNAPSHOT}, ${origin}, now() from question q
    where ${where}`.execute(db);
  await sql`update question q set version = v.version from question_version v
    where v.question_id = q.id and v.origin = ${origin} and v.version > q.version`.execute(db);
}

export async function up(db: Kysely<unknown>): Promise<void> {
  await keepVersion(db, 'legacy_before', sql`${LEGACY}`);
  await sql`update question q set answer_provenance = 'ai_suggested',
    review_reasons = case when 'ai_suggested' = any(review_reasons) then review_reasons
      else array_append(review_reasons, 'ai_suggested') end,
    status = case when status in ('excluded', 'archived', 'detected') then status
      else 'needs_review' end
    where ${atVersion('legacy_before')}`.execute(db);
  await keepVersion(db, 'legacy_reclassify', atVersion('legacy_before'));
}

/** Restores the kept state of each question still as reclassified; a later edit wins. */
export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`update question q set
      answer_provenance = b.snapshot->>'answer_provenance',
      review_reasons = array(select jsonb_array_elements_text(b.snapshot->'review_reasons')),
      status = b.snapshot->>'status'
    from question_version r, question_version b
    where r.question_id = q.id and r.version = q.version and r.origin = 'legacy_reclassify'
      and b.question_id = q.id and b.version = q.version - 1 and b.origin = 'legacy_before'`.execute(
    db,
  );
  await keepVersion(db, 'legacy_restore', atVersion('legacy_reclassify'));
}
