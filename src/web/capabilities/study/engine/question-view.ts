/**
 * A server study item as the workspace renders it. The workspace never decides what is shown:
 * the reveal exists only when the server sent a solution (FR-12-003, exam confidentiality).
 */
import type { ItemResponse } from '../../../../contracts/study.js';
import type {
  Block,
  Media,
  QuestionView,
  Reveal,
} from '../../../design-system/components/xr/study/model.js';
import { optionTextStart } from '../../exam-ui/rich-text.js';
import { layoutField, type FieldLayout } from './fields.js';

const ARABIC = /[؀-ۿ]/g;
const LATIN = /[A-Za-z]/g;

/** The text's own language: Arabic when Arabic letters outnumber Latin ones. */
const langOf = (text: string): 'en' | 'ar' =>
  (text.match(ARABIC)?.length ?? 0) > (text.match(LATIN)?.length ?? 0) ? 'ar' : 'en';

const figures = (ids: readonly string[]): Block[] =>
  ids.map((mediaId) => ({ kind: 'figure', mediaId }));

/** Only pictures with an address: one still on its way is left out until it arrives. */
function mediaOf(ids: readonly string[], url: (id: string) => string | null) {
  return Object.fromEntries(
    ids.flatMap((id): [string, Media][] => {
      const src = url(id);
      return src === null ? [] : [[id, { id, src, alt: '', caption: '' }]];
    }),
  );
}

/**
 * A question as any study source sends it (a study session item, a share-link attempt item):
 * its stored fields, a printed reference, and the solution only once the server sent one.
 */
export interface QuestionParts {
  stem: string;
  options: readonly { letter: string; label: string; text: string }[];
  multiSelect: boolean;
  pictureIds: readonly string[];
  optionPictureIds: Readonly<Record<string, readonly string[]>>;
  case: { text: string; pictures: readonly string[] } | null;
  /** Printed reference, e.g. "Book 2024 · Q 12"; empty when there is none to show. */
  source: string;
  solution: {
    answers: string[];
    explanation: string | null;
    pictureIds: readonly string[];
    sourceName: string;
  } | null;
}

function revealOf(q: QuestionParts, layouts: Record<string, FieldLayout>): Reveal | null {
  const s = q.solution;
  if (!s) return null;
  const explanation = s.explanation === null ? null : layoutField(s.explanation);
  if (explanation) layouts['explanation'] = explanation;
  return {
    correct: s.answers,
    explanation: [...(explanation?.blocks ?? []), ...figures(s.pictureIds)],
    sourceName: s.sourceName,
    references: [],
  };
}

function optionsOf(q: QuestionParts, layouts: Record<string, FieldLayout>) {
  return q.options.map((o) => {
    const layout = layoutField(o.text, { from: optionTextStart(o), tables: false });
    layouts[`option:${o.letter}`] = layout;
    const own = q.optionPictureIds[o.letter] ?? [];
    return { letter: o.letter, blocks: [...layout.blocks, ...figures(own)] };
  });
}

function caseOf(q: QuestionParts, layouts: Record<string, FieldLayout>) {
  if (!q.case) return undefined;
  const layout = layoutField(q.case.text);
  layouts['case'] = layout;
  const blocks = [...layout.blocks, ...figures(q.case.pictures)];
  return { title: '', blocks, continued: false };
}

/** Every picture the question may show now: stem, case, options and a sent solution. */
export const questionPictureIds = (q: QuestionParts) => [
  ...q.pictureIds,
  ...(q.case?.pictures ?? []),
  ...Object.values(q.optionPictureIds).flat(),
  ...(q.solution?.pictureIds ?? []),
];

/** The question, its reveal (null until the server sends one) and each field's offset map. */
export function shapeQuestion(id: string, q: QuestionParts, url: (id: string) => string | null) {
  const stem = layoutField(q.stem);
  const layouts: Record<string, FieldLayout> = { stem };
  const view: QuestionView = {
    id,
    lang: langOf(`${q.case?.text ?? ''}${q.stem}`),
    source: q.source,
    topics: [],
    case: caseOf(q, layouts),
    stem: [...stem.blocks, ...figures(q.pictureIds)],
    options: optionsOf(q, layouts),
    choose: q.multiSelect ? 0 : 1,
    media: mediaOf(questionPictureIds(q), url),
    plain: true,
  };
  return { view, reveal: revealOf(q, layouts), layouts };
}

type Printed = (n: number) => string;

const sourceOf = (item: ItemResponse, printed: Printed) => {
  const p = item.provenance;
  if (!p) return '';
  return `${p.source}${p.year ? ` ${p.year}` : ''} · ${printed(p.number)}`;
};

/** A study session item in the workspace. */
export function questionViewOf(
  sessionId: string,
  item: ItemResponse,
  url: (id: string) => string,
  /** The book's own number as the reader's language writes it. */
  printed: Printed = (n) => `Q ${n}`,
) {
  const s = item.solution;
  const solution = s && { ...s, sourceName: item.provenance?.source ?? '' };
  return shapeQuestion(
    `${sessionId}:${item.position}`,
    { ...item, source: sourceOf(item, printed), solution },
    url,
  );
}
