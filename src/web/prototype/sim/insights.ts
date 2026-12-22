import { entryOf } from './content.js';
import type { TagLevel } from './data-library.js';
import type { Db } from './db.js';
import { baseId, outcomeOf, type Outcome, type SessionRecord } from './sessions.js';

const DAY = 86_400_000;
const WEEK = 7 * DAY;

export interface Answer {
  questionId: string;
  outcome: Outcome;
  at: number;
}

/** Every answer in finished sessions (share-link takes belong to their owner, not here). */
export function answersOf(d: Db, sinceDays: number | null, bankId: string | null): Answer[] {
  const since = sinceDays === null ? 0 : Date.now() - sinceDays * DAY;
  return d.sessions
    .filter((s) => s.finished && s.kind !== 'take' && (s.finishedAt ?? 0) >= since)
    .flatMap((s) =>
      s.questionIds.map((id, i) => ({
        questionId: id,
        outcome: outcomeOf(id, s.items[i], s.questions),
        at: s.finishedAt ?? 0,
      })),
    )
    .filter((a) => !bankId || entryOf(d, a.questionId)?.bankId === bankId);
}

export interface Group {
  id: string;
  name: string;
  correct: number;
  answered: number;
  total: number;
}

const tally = (answers: readonly Answer[]) => ({
  correct: answers.filter((a) => a.outcome === 'correct').length,
  answered: answers.filter((a) => a.outcome !== 'unanswered').length,
  total: answers.length,
});

export interface GroupNames {
  other: string;
  unclassified: string;
}

/**
 * Accuracy per classification of one level (system or category). Groups with fewer than `min`
 * questions fold into "Other" so no figure stands on one or two answers (DEC-08).
 */
export function byTag(
  d: Db,
  answers: readonly Answer[],
  level: TagLevel,
  min: number,
  names: GroupNames,
): Group[] {
  const levelTags = new Map(d.tags.filter((t) => t.level === level).map((t) => [t.id, t.name]));
  const groups = new Map<string, Answer[]>();
  for (const a of answers) {
    const tags = d.assignments[baseId(a.questionId)] ?? [];
    const key = tags.find((t) => levelTags.has(t)) ?? 'unclassified';
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  const big: Group[] = [];
  const small: Answer[] = [];
  for (const [id, list] of groups) {
    if (list.length < min) small.push(...list);
    else big.push({ id, name: levelTags.get(id) ?? names.unclassified, ...tally(list) });
  }
  if (small.length) big.push({ id: 'other', name: names.other, ...tally(small) });
  return big.sort(
    (a, b) => a.correct / Math.max(1, a.answered) - b.correct / Math.max(1, b.answered),
  );
}

export interface Week {
  start: number;
  correct: number;
  answered: number;
}

/** Weekly accuracy points, oldest first; weeks without answers are left out, not zero-filled. */
export function weekly(answers: readonly Answer[]): Week[] {
  const weeks = new Map<number, Answer[]>();
  for (const a of answers) {
    const start = Math.floor(a.at / WEEK) * WEEK;
    weeks.set(start, [...(weeks.get(start) ?? []), a]);
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => a - b)
    .map(([start, list]) => ({ start, ...tally(list) }))
    .filter((w) => w.answered > 0);
}

export function summary(answers: readonly Answer[], sessions: readonly SessionRecord[]) {
  const t = tally(answers);
  const seconds = sessions.reduce(
    (sum, s) => sum + ((s.finishedAt ?? s.startedAt) - s.startedAt) / 1000,
    0,
  );
  return {
    ...t,
    unique: new Set(
      answers.filter((a) => a.outcome !== 'unanswered').map((a) => baseId(a.questionId)),
    ).size,
    seconds,
  };
}

/** The day (0 = today) an incorrect question comes back. Simulated: see `dueForecast`. */
const dueDay = (id: string) => [...id].reduce((h, c) => h + c.charCodeAt(0), 0) % 7;

const wrongIds = (answers: readonly Answer[]) => [
  ...new Set(answers.filter((a) => a.outcome === 'incorrect').map((a) => baseId(a.questionId))),
];

/**
 * Questions due for review in the next 7 days. Simulated: the real schedule comes from the
 * server's spaced-repetition data (DEC-12); here incorrect answers are spread over the week.
 */
export function dueForecast(answers: readonly Answer[]): number[] {
  const days = Array.from({ length: 7 }, () => 0);
  wrongIds(answers).forEach((id) => {
    days[dueDay(id)] = (days[dueDay(id)] ?? 0) + 1;
  });
  return days;
}

export const dueToday = (answers: readonly Answer[]) =>
  wrongIds(answers).filter((id) => dueDay(id) === 0);
