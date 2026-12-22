/**
 * A share-link attempt as the study workspace renders it (S-21, S-27, C-9). Pure, so it can be
 * tested: the server's attempt state and question become the workspace's rules, map, question
 * and answer state. Nothing is decided here: what is revealed, locked, timed or reachable is
 * only ever what the server said.
 */
import type { TakeItemResponse, TakeStateResponse } from '../../../../contracts/take.js';
import type {
  ItemState,
  MapCell,
  Rules,
  ToggleState,
} from '../../../design-system/components/xr/study/model.js';
import type { QuestionParts } from '../../study/engine/question-view.js';
import { navigationOf } from '../take-flow.js';

const idle = (on: boolean): ToggleState => ({ on, status: 'idle' });

/**
 * Practice that reveals each answer runs as Tutor (choose, then check); anything else as Exam
 * (each choice saved at once). Always limited: the receiver has no account to keep notes,
 * highlights or favourites in; the share's own flag is the exam mark, when the share allows it.
 */
export const takeRules = (
  state: TakeStateResponse,
  deadline: number | undefined,
  startedAt: number,
): Rules => ({
  mode: state.allowed.feedbackEachQuestion ? 'tutor' : 'exam',
  review: false,
  forwardOnly: state.allowed.navigation === 'forward',
  usesMark: state.allowed.flag,
  deadline,
  startedAt,
  limited: true,
});

/** The map: answered and flagged as the server keeps them; behind a forward-only share, locked. */
export function takeCells(state: TakeStateResponse): MapCell[] {
  const nav = navigationOf(state.allowed, state.position, state.total);
  return state.items.map((cell) => ({
    position: cell.position,
    answered: cell.answered,
    flagged: false,
    marked: cell.flagged,
    note: false,
    locked: !nav.canGo(cell.position),
    preview: '',
  }));
}

/** The question's fields; its solution only when the server sent feedback (never before). */
export function takePartsOf(item: TakeItemResponse): QuestionParts {
  const f = item.feedback;
  return {
    ...item,
    source: '',
    solution: f && {
      answers: f.answers,
      explanation: f.explanation,
      pictureIds: f.pictureIds,
      sourceName: '',
    },
  };
}

/** The shown question's state: the choice, the share's flag, and whether it can still change. */
export const takeItemState = (item: TakeItemResponse, chosen: string[]): ItemState => ({
  chosen,
  eliminated: [],
  submitted: item.feedback !== null,
  locked: !item.changeable,
  flag: idle(false),
  mark: idle(item.flagged),
  fav: idle(false),
  note: '',
  highlights: [],
  reported: false,
});
