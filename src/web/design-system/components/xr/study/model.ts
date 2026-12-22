/**
 * What the study workspace renders. Any session source (Tutor, Exam, invited study, share
 * links, or the prototype's simulation) is adapted into these shapes; the workspace never
 * decides correctness, locking or timing itself.
 */

/** A block of question content, kept as the source structured it. */
export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'list'; items: string[]; ordered?: boolean }
  | { kind: 'table'; caption?: string; head: string[]; rows: string[][]; numeric?: number[] }
  | { kind: 'figure'; mediaId: string };

export interface Media {
  id: string;
  src: string;
  alt: string;
  caption: string;
}

export interface OptionView {
  letter: string;
  blocks: Block[];
}

export interface CaseView {
  title: string;
  blocks: Block[];
  /** Collapsed to its opening lines for the second and later linked questions. */
  continued: boolean;
}

export interface QuestionView {
  id: string;
  /** Content language; sets the content direction independently of the UI. */
  lang: 'en' | 'ar';
  /** Printed source reference, e.g. "Synthetic Cardiology Review · Q 58". Never the position. */
  source: string;
  topics: string[];
  case?: CaseView | undefined;
  stem: Block[];
  options: OptionView[];
  /** How many options must be chosen (1 = single answer; 0 = one or more, number not told). */
  choose: number;
  media: Record<string, Media>;
  /** Stored text shown as is: no inline marks are read (production questions). */
  plain?: boolean | undefined;
}

export interface Reveal {
  correct: string[];
  explanation: Block[];
  sourceName: string;
  references: string[];
  /** Optional generated explanation, always kept apart from the source. */
  ai?: { provider: string; blocks: Block[] } | undefined;
}

/**
 * An explanation the learner may request from their AI provider when the source has none or
 * they want another view. Only offered when the capability is on (off by default).
 */
export interface AssistRequest {
  /** Named on the button: content leaves the app only to this provider. */
  provider: string;
  state: 'idle' | 'working' | 'failed';
  request(): void;
}

type SaveStatus = 'idle' | 'pending' | 'failed';
export interface ToggleState {
  on: boolean;
  status: SaveStatus;
}
export type MarkKind = 'flag' | 'mark' | 'fav';

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink';
export const HIGHLIGHT_COLORS: readonly HighlightColor[] = ['yellow', 'green', 'blue', 'pink'];

export interface Highlight {
  id: string;
  /** stem, case, explanation or option:<letter> */
  field: string;
  start: number;
  end: number;
  color: HighlightColor;
}

export interface ItemState {
  chosen: string[];
  eliminated: string[];
  /** Answer sent (Tutor) or session submitted (Exam). */
  submitted: boolean;
  /** Cannot change any more (per-question timing, finished session). */
  locked: boolean;
  flag: ToggleState;
  mark: ToggleState;
  fav: ToggleState;
  note: string;
  highlights: Highlight[];
  reported: boolean;
}

export type Mode = 'tutor' | 'exam';

export interface Rules {
  mode: Mode;
  /** Finished session opened for review: everything revealed, nothing changeable. */
  review: boolean;
  /** Per-question timing: forward only (DEC-07). */
  forwardOnly: boolean;
  /** Session-only "Mark for review" control (Exam convention). */
  usesMark: boolean;
  /** Exam deadline (epoch ms) when the session is timed. */
  deadline?: number | undefined;
  startedAt: number;
  /**
   * Share-link takes (C-9, BE-10): answering only. No marks, notes, highlights or elimination,
   * because the receiver has no account to keep them in.
   */
  limited?: boolean | undefined;
}

export interface MapCell {
  position: number;
  answered: boolean;
  flagged: boolean;
  marked: boolean;
  note: boolean;
  locked: boolean;
  /** The opening words of the stem, for the list view. */
  preview: string;
  /** Only when the rules allow correctness to be shown. */
  result?: 'correct' | 'incorrect' | undefined;
}
