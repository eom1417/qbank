import type {
  ItemState,
  MapCell,
  Mode,
  QuestionView,
} from '../../design-system/components/xr/study/model.js';
import type { SimQuestion } from './blocks.js';

export type Timing = 'none' | 'total' | 'per_question';
export interface SimConfig {
  mode: Mode;
  timing: Timing;
  count: number;
  /** Total minutes when a link or round sets its own; else 90 s per question. */
  minutes?: number | undefined;
}

/** Seconds a whole-session limit allows. */
export const totalSeconds = (c: SimConfig) =>
  c.minutes ? c.minutes * 60 : c.count * SECONDS_PER_QUESTION;

/** Seconds per question for both timed variants in the simulation. */
export const SECONDS_PER_QUESTION = 90;

export const freshItem = (): ItemState => ({
  chosen: [],
  eliminated: [],
  submitted: false,
  locked: false,
  flag: { on: false, status: 'idle' },
  mark: { on: false, status: 'idle' },
  fav: { on: false, status: 'idle' },
  note: '',
  highlights: [],
  reported: false,
});

/** Mirrors the server: nothing changes after answering (Tutor), locking or finishing. */
export const editable = (item: ItemState, finished: boolean) =>
  !finished && !item.locked && !item.submitted;

/** Choosing an option restores it if it was eliminated. */
export const withChoice = (item: ItemState, letters: string[]): ItemState => ({
  ...item,
  chosen: letters,
  eliminated: item.eliminated.filter((l) => !letters.includes(l)),
});

/** Eliminating the chosen option clears the choice (study-tools rule). */
export const withElimination = (item: ItemState, letters: string[]): ItemState => ({
  ...item,
  eliminated: letters,
  chosen: item.chosen.filter((l) => !letters.includes(l)),
});

/** No correctness before it is allowed: Tutor after answering, Exam only after submitting. */
export const revealed = (mode: Mode, item: ItemState, finished: boolean) =>
  finished || (mode === 'tutor' && item.submitted);

const plain = (text: string) => text.replace(/\*\*|\[\[|\]\]|[_^]\{|\}/g, '');

/** The opening words of the stem (lists, navigator, search results). */
export function preview(view: QuestionView): string {
  const first = view.stem.find((b) => b.kind === 'p');
  const text = first && first.kind === 'p' ? plain(first.text) : '';
  return text.length > 96 ? `${text.slice(0, 96)}…` : text;
}

function resultOf(q: SimQuestion, item: ItemState) {
  if (item.chosen.length === 0) return undefined;
  const right =
    item.chosen.length === q.reveal.correct.length &&
    item.chosen.every((l) => q.reveal.correct.includes(l));
  return right ? ('correct' as const) : ('incorrect' as const);
}

export function cellsOf(
  questions: readonly SimQuestion[],
  items: readonly ItemState[],
  mode: Mode,
  finished: boolean,
): MapCell[] {
  return questions.map((q, position) => {
    const item = items[position] ?? freshItem();
    return {
      position,
      answered: item.chosen.length > 0,
      flagged: item.flag.on,
      marked: item.mark.on,
      note: item.note.trim() !== '',
      locked: item.locked,
      preview: preview(q.view),
      result: revealed(mode, item, finished) ? resultOf(q, item) : undefined,
    };
  });
}
