import type {
  AssistRequest,
  Highlight,
  ItemState,
  MapCell,
  MarkKind,
  QuestionView,
  Reveal,
  Rules,
} from './model.js';

/**
 * What the workspace needs from a running session. The session owns every rule: what is
 * revealed, what is locked, timing and persistence. The workspace only renders and asks.
 */
export interface StudySession {
  rules: Rules;
  total: number;
  /** Zero-based position of the open question. */
  position: number;
  question: QuestionView;
  state: ItemState;
  /** Present only when the rules allow correctness and explanations to be shown. */
  reveal: Reveal | null;
  cells: readonly MapCell[];
  /** Changes not yet confirmed by the server (marks, answers). */
  unsaved: number;
  /** A short line about the last save problem, cleared on the next success. */
  saveProblem: string | null;
  go(position: number): void;
  choose(letters: string[]): void;
  eliminate(letters: string[]): void;
  submit(): void;
  toggle(kind: MarkKind): void;
  saveNote(text: string): Promise<void>;
  setHighlights(list: Highlight[]): void;
  /** Present only when the learner has turned the explanation capability on. */
  assist?: AssistRequest | undefined;
  report(kind: string, detail: string): void;
  finish(): void;
}
