import type { Doubt, DraftQuestion, FileLines } from '../contract.js';
import { allLines } from './question-lines.js';

// A1: what OCR could not read, or read only in part, said where it happened. The question it
// belongs to is held: the words nobody read may be its option, its case or its answer.

interface Gap {
  page: number;
  /** The top of the picture that was not read; 0 for a whole page. */
  top: number;
  unitId: string | null;
  failed: boolean;
}

function gapsOf(file: FileLines): Gap[] {
  const pages = file.pages.flatMap((page): Gap[] =>
    page.ocrGap
      ? [{ page: page.page, top: 0, unitId: null, failed: page.ocrGap === 'failed' }]
      : [],
  );
  const pictures = file.units.pages
    .flatMap((page) => page.units)
    .flatMap((unit): Gap[] =>
      unit.ocr?.unreadable || unit.ocr?.reduced
        ? [
            {
              page: unit.page,
              top: unit.box.y0,
              unitId: unit.id,
              failed: unit.ocr.unreadable === true,
            },
          ]
        : [],
    );
  return [...pages, ...pictures];
}

/** The last question that starts before the gap: what follows it may have been its own. */
function questionBefore(file: FileLines, gap: Gap, questions: DraftQuestion[]): number {
  return questions.findLastIndex((question) => {
    const first = file.lines[Math.min(...allLines(question))];
    if (!first) return false;
    return first.page < gap.page || (first.page === gap.page && first.box.y0 <= gap.top);
  });
}

/** The questions a gap touches: those that read or show it, else the one before it. */
function touched(file: FileLines, gap: Gap, questions: DraftQuestion[]): number[] {
  const inside = (id: number) => {
    const line = file.lines[id];
    return gap.unitId === null ? line?.page === gap.page : line?.unitId === gap.unitId;
  };
  const own = questions.flatMap((question, index) =>
    question.pictures.some((picture) => picture.unitId === gap.unitId) ||
    allLines(question).some(inside)
      ? [index]
      : [],
  );
  if (own.length > 0) return own;
  const before = questionBefore(file, gap, questions);
  return before >= 0 ? [before] : [];
}

const detailOf = (gap: Gap) => {
  const what = gap.unitId === null ? 'This page' : 'A picture on this page';
  return gap.failed
    ? `${what} could not be read (OCR failed or ran out of time).`
    : `${what} was only partly read (the better OCR reading failed or ran out of time).`;
};

/** One finding per unread or partly read page or picture, for each question it touches. */
export function readingGaps(file: FileLines, questions: DraftQuestion[]): Doubt[] {
  return gapsOf(file).flatMap((gap) => {
    const indexes: (number | null)[] = touched(file, gap, questions);
    return (indexes.length > 0 ? indexes : [null]).map((question) => ({
      check: 'incomplete_read' as const,
      question,
      lines: [],
      pages: [gap.page],
      detail: detailOf(gap),
    }));
  });
}
