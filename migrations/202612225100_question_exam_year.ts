// D8 (FLT-01, BE-7): a question's exam year, apart from its book's edition year. Null when not
// known. The only reliable source already stored is the import's own `year:YYYY` label read from
// the question (Q67, origin `import`): a question with exactly one such label takes that year;
// several years or none leave it null (nothing invented).
// Additive only. Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('question').addColumn('exam_year', 'integer').execute();
  await sql`
    update question q set exam_year = one.year
    from (
      select qt.question_id, min(substring(t.name from 6)::integer) as year
      from question_tag qt
      join tag t on t.id = qt.tag_id and t.owner_id = qt.owner_id
      where qt.origin = 'import' and t.name ~ '^year:(19|20)[0-9]{2}$'
      group by qt.question_id
      having count(*) = 1
    ) one
    where one.question_id = q.id
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('question').dropColumn('exam_year').execute();
}
