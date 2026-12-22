import type { ItemState } from '../../design-system/components/xr/study/model.js';
import type { SimQuestion } from './blocks.js';
import { AUTHORED } from './fixtures.js';
import { freshItem, type SimConfig } from './rules.js';

export type SessionKind = 'study' | 'review' | 'take' | 'round';

/** One stored session: what the server keeps (position, answers, marks, timing). */
export interface SessionRecord {
  id: string;
  kind: SessionKind;
  title: string;
  config: SimConfig;
  questionIds: string[];
  position: number;
  items: ItemState[];
  finished: boolean;
  startedAt: number;
  questionStartedAt: number;
  finishedAt: number | null;
  roundId: string | null;
  linkId: string | null;
  /** Frozen copies of edited or imported questions, as they read when the session started. */
  questions?: Record<string, SimQuestion>;
}

export interface Marks {
  flag: boolean;
  fav: boolean;
  note: string;
}

export const baseId = (id: string) => id.split('~')[0] ?? id;

/** The synthetic question behind an id; repeats (`id~n`) keep their own identity. */
export function questionById(id: string): SimQuestion {
  const q = AUTHORED.find((x) => x.view.id === baseId(id)) ?? (AUTHORED[0] as SimQuestion);
  return id === q.view.id ? q : { ...q, view: { ...q.view, id } };
}

type Frozen = SessionRecord['questions'];

/** The question as this session froze it, else the authored one. */
export function questionIn(frozen: Frozen, id: string): SimQuestion {
  const copy = frozen?.[baseId(id)];
  return copy ? { ...copy, view: { ...copy.view, id } } : questionById(id);
}

/** Ids for a session of `count` drawn in order from `pool` (repeats get a round suffix). */
export function drawIds(pool: readonly string[], count: number): string[] {
  if (pool.length === 0) return [];
  return Array.from({ length: count }, (_, i) => {
    const id = pool[i % pool.length] as string;
    const round = Math.floor(i / pool.length);
    return round === 0 ? id : `${id}~${round}`;
  });
}

interface NewSession {
  kind: SessionKind;
  title: string;
  config: SimConfig;
  questionIds: string[];
  roundId?: string;
  linkId?: string;
  questions?: Record<string, SimQuestion>;
}

/** A new session; the learner's existing flags, favourites and notes come with each question. */
export function newSession(spec: NewSession, marks: Record<string, Marks>): SessionRecord {
  const now = Date.now();
  const items = spec.questionIds.map((id) => {
    const m = marks[baseId(id)];
    const item = freshItem();
    if (!m || spec.kind === 'take') return item;
    return {
      ...item,
      flag: { on: m.flag, status: 'idle' as const },
      fav: { on: m.fav, status: 'idle' as const },
      note: m.note,
    };
  });
  return {
    id: `s-${now.toString(36)}`,
    kind: spec.kind,
    title: spec.title,
    config: { ...spec.config, count: spec.questionIds.length },
    questionIds: spec.questionIds,
    position: 0,
    items,
    finished: false,
    startedAt: now,
    questionStartedAt: now,
    finishedAt: null,
    roundId: spec.roundId ?? null,
    linkId: spec.linkId ?? null,
    questions: spec.questions ?? {},
  };
}

/** Marks are the learner's, per question: a session's latest state updates them. */
export function marksFrom(record: SessionRecord, marks: Record<string, Marks>) {
  if (record.kind === 'take') return marks;
  const next = { ...marks };
  record.items.forEach((item, i) => {
    const id = baseId(record.questionIds[i] ?? '');
    next[id] = { flag: item.flag.on, fav: item.fav.on, note: item.note };
  });
  return next;
}

export type Outcome = 'correct' | 'incorrect' | 'unanswered';

export function outcomeOf(
  questionId: string,
  item: ItemState | undefined,
  frozen: Frozen,
): Outcome {
  if (!item || item.chosen.length === 0) return 'unanswered';
  const correct = questionIn(frozen, questionId).reveal.correct;
  const right =
    item.chosen.length === correct.length && item.chosen.every((l) => correct.includes(l));
  return right ? 'correct' : 'incorrect';
}

export interface Result {
  correct: number;
  incorrect: number;
  unanswered: number;
  total: number;
  /** correct ÷ all questions */
  score: number;
  /** correct ÷ answered; null when nothing was answered */
  accuracy: number | null;
  seconds: number;
  outcomes: Outcome[];
}

export function resultOf(record: SessionRecord): Result {
  const outcomes = record.questionIds.map((id, i) =>
    outcomeOf(id, record.items[i], record.questions),
  );
  const count = (o: Outcome) => outcomes.filter((x) => x === o).length;
  const correct = count('correct');
  const incorrect = count('incorrect');
  const total = outcomes.length;
  const end = record.finishedAt ?? Date.now();
  return {
    correct,
    incorrect,
    unanswered: count('unanswered'),
    total,
    score: total ? correct / total : 0,
    accuracy: correct + incorrect ? correct / (correct + incorrect) : null,
    seconds: Math.round((end - record.startedAt) / 1000),
    outcomes,
  };
}
