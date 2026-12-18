import type { GuideAt } from '../../domain/document-map/guide.js';
import type { Doubt, DraftQuestion, FileLines, LineRole } from '../contract.js';
import { chapterBy } from '../link/assemble.js';

// DEC-54 §8: what the map expects of a settled chapter. A gap in its printed numbers is only a
// doubt when the book shows a question is missing there (more printed answers than questions);
// an intentional gap with no such evidence is said, harmless, and holds nothing.

type Counts = Map<number, { answers: number[]; questions: number }>;

/** The guide of settled sections only: an unsettled section is left to the generic rules. */
const settledOnly =
  (guide: GuideAt): GuideAt =>
  (page) => {
    const at = guide(page);
    return at?.pattern ? at : null;
  };

const printedAnswer = (role: LineRole) => role.role === 'answer' && (role.letters?.length ?? 0) > 0;

const guideOfLine = (file: FileLines, guide: GuideAt, line: number) => {
  const page = file.lines[line]?.page;
  return page === undefined ? null : guide(page);
};

/** The pages of a settled chapter's questions: where a missing one may be read again. */
const questionPages = (file: FileLines, settled: GuideAt, chapter: number) =>
  file.pages
    .map((page) => page.page)
    .filter((page) => settled(page)?.kind === 'questions' && settled(page)?.chapter === chapter);

/**
 * A forward jump the next question goes on from (or the last question): an intentional gap.
 * A number the next question does not follow on from (9, 383, 10) is a misread, never a gap.
 */
function isGap(questions: DraftQuestion[], index: number): boolean {
  const [before, here, after] = [questions[index - 1], questions[index], questions[index + 1]];
  if (!before || !here || here.number <= before.number) return false;
  return !after || after.number === here.number + 1;
}

/** Printed answers and read questions per settled chapter. */
function countsOf(file: FileLines, roles: LineRole[], questions: DraftQuestion[], guide: GuideAt) {
  const counts: Counts = new Map();
  const at = (chapter: number) => {
    const known = counts.get(chapter) ?? { answers: [], questions: 0 };
    counts.set(chapter, known);
    return known;
  };
  for (const role of roles.filter(printedAnswer)) {
    const mapped = guideOfLine(file, guide, role.line);
    if (mapped) at(mapped.answersFor ?? mapped.chapter).answers.push(role.line);
  }
  const chapterOf = chapterBy(file, guide);
  for (const question of questions) {
    const chapter = chapterOf(question);
    if (chapter !== null && question.options.length > 0) at(chapter).questions += 1;
  }
  return counts;
}

/**
 * The numbering doubts, harmless for a gap in a settled chapter that is not short, and one for each
 * settled chapter that prints more answers than the questions read in it.
 */
export function chapterChecks(
  file: FileLines,
  roles: LineRole[],
  questions: DraftQuestion[],
  guide: GuideAt,
  numbering: Doubt[],
): Doubt[] {
  const settled = settledOnly(guide);
  const counts = countsOf(file, roles, questions, settled);
  const short = [...counts].filter(([, c]) => c.answers.length > c.questions);
  const shortChapters = new Set(short.map(([chapter]) => chapter));
  const chapterOf = chapterBy(file, settled);
  const said = numbering.map((doubt) => {
    const question = doubt.question === null ? undefined : questions[doubt.question];
    const chapter = question ? chapterOf(question) : null;
    const gap = doubt.question !== null && isGap(questions, doubt.question);
    return chapter === null || shortChapters.has(chapter) || !gap
      ? doubt
      : { ...doubt, harmless: true };
  });
  const expected = short.map(([chapter, c]): Doubt => ({
    check: 'expected_question',
    question: null,
    lines: c.answers,
    pages: questionPages(file, settled, chapter),
    detail: `Chapter ${chapter} prints ${c.answers.length} answers for ${c.questions} questions.`,
  }));
  return [...said, ...expected];
}
