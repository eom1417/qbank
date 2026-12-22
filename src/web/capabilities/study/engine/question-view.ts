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

function mediaOf(ids: readonly string[], url: (id: string) => string) {
  return Object.fromEntries(
    ids.map((id): [string, Media] => [id, { id, src: url(id), alt: '', caption: '' }]),
  );
}

const sourceOf = (item: ItemResponse) => {
  const p = item.provenance;
  if (!p) return '';
  return `${p.source}${p.year ? ` ${p.year}` : ''} · Q ${p.number}`;
};

function revealOf(item: ItemResponse, layouts: Record<string, FieldLayout>): Reveal | null {
  const s = item.solution;
  if (!s) return null;
  const explanation = s.explanation === null ? null : layoutField(s.explanation);
  if (explanation) layouts['explanation'] = explanation;
  return {
    correct: s.answers,
    explanation: [...(explanation?.blocks ?? []), ...figures(s.pictureIds)],
    sourceName: item.provenance?.source ?? '',
    references: [],
  };
}

function optionsOf(item: ItemResponse, layouts: Record<string, FieldLayout>) {
  return item.options.map((o) => {
    const layout = layoutField(o.text, { from: optionTextStart(o), tables: false });
    layouts[`option:${o.letter}`] = layout;
    const own = item.optionPictureIds[o.letter] ?? [];
    return { letter: o.letter, blocks: [...layout.blocks, ...figures(own)] };
  });
}

function caseOf(item: ItemResponse, layouts: Record<string, FieldLayout>) {
  if (!item.case) return undefined;
  const layout = layoutField(item.case.text);
  layouts['case'] = layout;
  const blocks = [...layout.blocks, ...figures(item.case.pictures)];
  return { title: '', blocks, continued: false };
}

const allPictures = (item: ItemResponse) => [
  ...item.pictureIds,
  ...(item.case?.pictures ?? []),
  ...Object.values(item.optionPictureIds).flat(),
  ...(item.solution?.pictureIds ?? []),
];

/** The question, its reveal (null until the server sends one) and each field's offset map. */
export function questionViewOf(sessionId: string, item: ItemResponse, url: (id: string) => string) {
  const stem = layoutField(item.stem);
  const layouts: Record<string, FieldLayout> = { stem };
  const view: QuestionView = {
    id: `${sessionId}:${item.position}`,
    lang: langOf(`${item.case?.text ?? ''}${item.stem}`),
    source: sourceOf(item),
    topics: [],
    case: caseOf(item, layouts),
    stem: [...stem.blocks, ...figures(item.pictureIds)],
    options: optionsOf(item, layouts),
    choose: item.multiSelect ? 0 : 1,
    media: mediaOf(allPictures(item), url),
    plain: true,
  };
  return { view, reveal: revealOf(item, layouts), layouts };
}
