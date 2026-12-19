// M34 P5: the value filter (curriculum level 5, Q56–Q58). From what a question owns beyond its
// stem and options, keep what explains the answer: the file's explanation text verbatim and whole
// (never cut, DF-09), and figures, tables and handwriting, the nearest first. Marks,
// filler and anything unsure are left out: the explanation is optional, doubt means drop.
import type { PipelinePicture, PipelineQuestion } from './question.js';

/** Explanation pictures kept per question: images (figures, handwriting) and tables. */
const MAX_IMAGES = 3;
const MAX_TABLES = 2;

/** Classes worth showing after the reveal; text pictures already became explanation text. */
const IMAGE_CLASSES = new Set<PipelinePicture['imageClass']>([
  'figure',
  'handwriting',
  'handwriting_ink',
]);

/** The explanation exactly as printed, never shortened (DF-09); null when it is empty. */
export function keptExplanationText(text: string | null): string | null {
  return text === null || text.trim() === '' ? null : text;
}

/** How far a picture is from the question's area: pages first, then the vertical gap. */
function distance(question: PipelineQuestion, picture: PipelinePicture): number {
  const anchor = question.area.at(-1) ?? { page: question.page, box: null };
  const pages = Math.abs(picture.spot.page - anchor.page);
  const gap = anchor.box ? Math.abs(picture.spot.box.y0 - anchor.box.y1) : 0;
  return pages * 100_000 + gap;
}

/** The explanation pictures worth keeping, within the limits, nearest first. */
function keptExplanation(question: PipelineQuestion, pictures: readonly PipelinePicture[]) {
  const nearest = [...pictures].sort((a, b) => distance(question, a) - distance(question, b));
  const tables = nearest.filter((picture) => picture.imageClass === 'table');
  const images = nearest.filter((picture) => IMAGE_CLASSES.has(picture.imageClass));
  return new Set([...tables.slice(0, MAX_TABLES), ...images.slice(0, MAX_IMAGES)]);
}

/**
 * The question with only valuable explanation parts. Its own, its options' and its case's
 * pictures are never dropped here; everything else of the question is unchanged.
 */
export function filterValue(question: PipelineQuestion): PipelineQuestion {
  const explained = question.pictures.filter((picture) => picture.placement === 'explanation');
  const kept = keptExplanation(question, explained);
  return {
    ...question,
    explanation: keptExplanationText(question.explanation),
    pictures: question.pictures.filter(
      (picture) => picture.placement !== 'explanation' || kept.has(picture),
    ),
  };
}
