import type {
  Block,
  Media,
  OptionView,
  QuestionView,
  Reveal,
} from '../../design-system/components/xr/study/model.js';

/** One synthetic question with what the server would reveal after answering. */
export interface SimQuestion {
  view: QuestionView;
  reveal: Reveal;
}

export const p = (text: string): Block => ({ kind: 'p', text });
export const h = (text: string): Block => ({ kind: 'h', text });
export const list = (items: string[], ordered = false): Block => ({ kind: 'list', items, ordered });
export const fig = (mediaId: string): Block => ({ kind: 'figure', mediaId });
export const table = (
  head: string[],
  rows: string[][],
  caption?: string,
  numeric: number[] = [1],
): Block =>
  caption
    ? { kind: 'table', head, rows, caption, numeric }
    : { kind: 'table', head, rows, numeric };

const LETTERS = 'ABCDEFGHI';

/** Options from plain strings (one paragraph each) or ready blocks. */
export const options = (items: (string | Block[])[]): OptionView[] =>
  items.map((item, i) => ({
    letter: LETTERS.charAt(i),
    blocks: typeof item === 'string' ? [p(item)] : item,
  }));

const base = import.meta.env.BASE_URL;

/** A synthetic figure produced by scripts/prototype/make_media.py. */
export const media = (id: string, file: string, alt: string, caption: string): Media => ({
  id,
  src: `${base}media/${file}`,
  alt,
  caption,
});

export const SIMULATED_SOURCE = 'Simulated Review Bank';
const SIMULATED_REF = 'Synthetic reference for the prototype — not a real citation.';

type RevealInput = Omit<Reveal, 'sourceName' | 'references'> &
  Partial<Pick<Reveal, 'sourceName' | 'references'>>;
type SimInput = Omit<QuestionView, 'choose' | 'media'> &
  Partial<Pick<QuestionView, 'choose' | 'media'>> & { reveal: RevealInput };

/** One synthetic question; single answer, no figures and the simulated source by default. */
export function sim({ reveal, ...view }: SimInput): SimQuestion {
  return {
    view: { choose: 1, media: {}, ...view },
    reveal: { sourceName: SIMULATED_SOURCE, references: [SIMULATED_REF], ...reveal },
  };
}
