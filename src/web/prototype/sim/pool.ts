import type { Db } from './db.js';
import { entryOf, studyEntries } from './content.js';
import type { TagLevel } from './data-library.js';
import { answersOf, dueToday } from './insights.js';
import { baseId, outcomeOf } from './sessions.js';

export type Kind =
  'all' | 'new' | 'incorrect' | 'due' | 'flagged' | 'favourites' | 'unanswered' | 'mix';

export interface Picks {
  bankIds: string[];
  years: number[];
  systems: string[];
  /** Main categories and subtopics; they narrow the chosen systems. */
  topics: string[];
  kind: Kind;
}

export const ALL_PICKS: Picks = { bankIds: [], years: [], systems: [], topics: [], kind: 'all' };

/** The banks this account may study: its own (not archived) and those shared with it. */
export function studyBanks(d: Db) {
  return d.banks.filter((b) => !b.archived && (d.role === 'owner' || b.sharedBy !== null));
}

/** Last recorded outcome per question across finished and running sessions. */
function history(d: Db) {
  const seen = new Map<string, 'correct' | 'incorrect' | 'unanswered'>();
  for (const s of d.sessions) {
    if (s.kind === 'take') continue;
    s.questionIds.forEach((id, i) => {
      const outcome = outcomeOf(id, s.items[i], s.questions);
      if (outcome !== 'unanswered' || !seen.has(baseId(id))) seen.set(baseId(id), outcome);
    });
  }
  return seen;
}

function kindTest(d: Db, kind: Kind) {
  const seen = history(d);
  const due = new Set(kind === 'due' ? dueToday(answersOf(d, null, null)) : []);
  const tests: Record<Kind, (id: string) => boolean> = {
    all: () => true,
    mix: () => true,
    new: (id) => !seen.has(id),
    incorrect: (id) => seen.get(id) === 'incorrect',
    due: (id) => due.has(id),
    flagged: (id) => d.marks[id]?.flag === true,
    favourites: (id) => d.marks[id]?.fav === true,
    unanswered: (id) => seen.get(id) === 'unanswered',
  };
  return tests[kind];
}

const yearOf = (d: Db, id: string) =>
  d.books.find((b) => b.id === entryOf(d, id)?.bookId)?.editionYear;

const tagged = (d: Db, tags: readonly string[]) => (id: string) =>
  tags.length === 0 || tags.some((t) => d.assignments[id]?.includes(t));

/** Question ids matching each step's picks; the builder shows the count at every stage. */
export function pool(d: Db, picks: Picks) {
  const banks = studyBanks(d).map((b) => b.id);
  const chosen = picks.bankIds.length ? picks.bankIds : banks;
  const inBanks = studyEntries(d)
    .filter((e) => banks.includes(e.bankId) && chosen.includes(e.bankId))
    .map((e) => e.id);
  const inYears = inBanks.filter(
    (id) => !picks.years.length || picks.years.includes(yearOf(d, id) ?? 0),
  );
  const inSystems = inYears.filter(tagged(d, picks.systems));
  const inTopics = inSystems.filter(tagged(d, picks.topics));
  const final = inTopics.filter(kindTest(d, picks.kind));
  return { inBanks, inYears, inSystems, inTopics, final };
}

/** Smart Mix shares, in percent (DEC-10: 50 new, 30 incorrect, 20 review). */
export interface Shares {
  fresh: number;
  incorrect: number;
  review: number;
}
export const DEFAULT_SHARES: Shares = { fresh: 50, incorrect: 30, review: 20 };

/** Fills each share in turn; places a share cannot fill go to the remaining questions. */
export function mixIds(d: Db, ids: readonly string[], count: number, shares: Shares): string[] {
  const seen = history(d);
  const isFresh = (id: string) => !seen.has(id) || seen.get(id) === 'unanswered';
  const take = (test: (id: string) => boolean, share: number) =>
    ids.filter(test).slice(0, Math.round((count * share) / 100));
  const picked = [
    ...take(isFresh, shares.fresh),
    ...take((id) => seen.get(id) === 'incorrect', shares.incorrect),
    ...take((id) => seen.get(id) === 'correct', shares.review),
  ];
  const rest = ids.filter((id) => !picked.includes(id));
  return [...picked, ...rest].slice(0, count);
}

/** Edition years available in the chosen banks. */
export function yearsIn(d: Db, bankIds: readonly string[]) {
  const banks = bankIds.length ? bankIds : studyBanks(d).map((b) => b.id);
  const years = d.books.filter((b) => banks.includes(b.bankId)).map((b) => b.editionYear);
  return [...new Set(years)].sort((a, b) => b - a);
}

/** Classifications of the given levels present among the questions, with counts. */
export function tagsIn(d: Db, ids: readonly string[], levels: readonly TagLevel[]) {
  return d.tags
    .filter((t) => levels.includes(t.level))
    .map((t) => ({ tag: t, count: ids.filter((id) => d.assignments[id]?.includes(t.id)).length }))
    .filter((x) => x.count > 0);
}
