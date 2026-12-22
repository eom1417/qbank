import type { StudyKind } from '../../../../contracts/study.js';
import type { PoolQuestion } from '../../questions/index.js';
import { stateOf, type Attempt, type QuestionState } from './mastery.js';
import { shuffled } from '../../exam-rules/index.js';
import { DEFAULT_SHARES, mixCounts, type MixGroup, type Shares } from './smart-mix.js';

/** Every graded answer of the owner's, by question, oldest first. */
export type History = ReadonlyMap<string, readonly Attempt[]>;

/**
 * The Smart Mix group of a question (FR-14-003…005): never answered is new; weak, or wrong last
 * time, is weak; answered before and due again is due. Others are not drawn by a mix.
 */
export function groupOf(state: QuestionState): MixGroup | null {
  if (state.attempts === 0) return 'new';
  if (state.level === 'weak' || state.lastCorrect === false) return 'weak';
  return state.isDue ? 'due' : null;
}

/** Whether a question fits the session kind (FR-12-002). Flagged is filtered in the pool. */
function fitsKind(kind: StudyKind, state: QuestionState): boolean {
  if (kind === 'new') return state.attempts === 0;
  if (kind === 'wrong') return state.lastCorrect === false;
  if (kind === 'weak') return groupOf(state) === 'weak';
  if (kind === 'due') return state.attempts > 0 && state.isDue;
  return true;
}

/**
 * One question per exact copy (FR-14-006, FR-10-005, UAT-059): the same question kept twice is
 * never asked twice in one session. A copy is the same text with the same key and no picture or
 * case (`sameAs`, M42); the same text with another key, picture or case stays, as do similar ones.
 */
function oncePerText(pool: readonly PoolQuestion[]): PoolQuestion[] {
  const seen = new Set<string>();
  return pool.filter((question) => {
    if (question.sameAs === null) return true;
    if (seen.has(question.sameAs)) return false;
    seen.add(question.sameAs);
    return true;
  });
}

/**
 * The history a session choice reads (M42): a question's own attempts and those of its exact
 * copies in other sources (`sameAs`: same text, options and key, no picture or case), oldest
 * first. A copy answered before is not new. Grading and analytics keep each question's own.
 */
export function withSameQuestions(
  pool: readonly PoolQuestion[],
  history: History,
  sameAs: ReadonlyMap<string, string>,
): History {
  const byKey = new Map<string, Attempt[]>();
  for (const [id, key] of sameAs)
    byKey.set(key, [...(byKey.get(key) ?? []), ...(history.get(id) ?? [])]);
  const merged = new Map(history);
  for (const question of pool) {
    const shared = question.sameAs ? byKey.get(question.sameAs) : undefined;
    if (!shared) continue;
    const own = history.get(question.id) ?? [];
    const all = [...new Set([...own, ...shared])];
    merged.set(
      question.id,
      all.sort((a, b) => a.at.getTime() - b.at.getTime()),
    );
  }
  return merged;
}

/**
 * The questions whose last time in a finished session was left unanswered: one answered since
 * then is no longer among them.
 */
export function lastLeft(
  left: readonly { questionId: string; at: Date }[],
  history: History,
): Set<string> {
  const answeredAt = (id: string) => history.get(id)?.at(-1)?.at.getTime() ?? 0;
  return new Set(
    left.filter((l) => l.at.getTime() > answeredAt(l.questionId)).map((l) => l.questionId),
  );
}

const stateIn = (history: History, id: string, now: Date) => stateOf(history.get(id) ?? [], now);

/** The questions a session of this kind may draw from, each text once. */
export function candidatesFor(
  kind: StudyKind,
  pool: readonly PoolQuestion[],
  history: History,
  now: Date,
) {
  return oncePerText(pool.filter((q) => fitsKind(kind, stateIn(history, q.id, now))));
}

/**
 * Every question of the pool a session of this kind could ask, copies included (FLT-01): what
 * the filters may offer and count "up to". A Smart Mix takes any question of one of its groups.
 */
export function fittingIds(
  kind: StudyKind,
  pool: readonly PoolQuestion[],
  history: History,
  now: Date,
): Set<string> {
  const fits = (q: PoolQuestion) => {
    const state = stateIn(history, q.id, now);
    return kind === 'smart_mix' ? groupOf(state) !== null : fitsKind(kind, state);
  };
  return new Set(pool.filter(fits).map((q) => q.id));
}

/** The pool sorted into the three Smart Mix groups, each text once. */
export function mixGroups(pool: readonly PoolQuestion[], history: History, now: Date) {
  const groups: Record<MixGroup, PoolQuestion[]> = { new: [], weak: [], due: [] };
  for (const q of oncePerText(pool)) {
    const group = groupOf(stateIn(history, q.id, now));
    if (group) groups[group].push(q);
  }
  return groups;
}

interface MixPick {
  question: PoolQuestion;
  reason: MixGroup;
}

/**
 * A Smart Mix (FR-14-001, FR-14-002): the counts by the shares, any shortfall moved by the
 * declared rule, each question with why it was chosen (FR-14-008), in a random order.
 */
export function smartMix(
  groups: Record<MixGroup, PoolQuestion[]>,
  size: number,
  random: () => number,
  shares: Shares = DEFAULT_SHARES,
) {
  const available = { new: groups.new.length, weak: groups.weak.length, due: groups.due.length };
  const counts = mixCounts(size, available, shares);
  const picks: MixPick[] = (['new', 'weak', 'due'] as const).flatMap((reason) =>
    shuffled(groups[reason], random)
      .slice(0, counts[reason])
      .map((question) => ({ question, reason })),
  );
  return { picks: shuffled(picks, random), counts };
}
