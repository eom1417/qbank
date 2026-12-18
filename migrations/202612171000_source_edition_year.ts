// M42: the year of the book a source is (its edition), for studying by year. Proposed from the
// file name when it names exactly one year; otherwise left empty for the owner, never guessed.
// Additive only. Immutable once applied: add a new migration instead of editing this one.
import { sql, type Kysely } from 'kysely';

const YEAR = String.raw`(?<![0-9])(19[5-9][0-9]|20[0-9]{2})(?![0-9])`;

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`alter table source add column edition_year smallint
    check (edition_year between 1950 and 2100)`.execute(db);
  await sql`update source set edition_year = (regexp_match(file_name, ${YEAR}))[1]::smallint
    where (select count(distinct m[1]) from regexp_matches(file_name, ${YEAR}, 'g') as m) = 1`.execute(
    db,
  );
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`alter table source drop column if exists edition_year`.execute(db);
}
