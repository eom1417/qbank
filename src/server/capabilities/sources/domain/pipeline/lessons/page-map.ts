// B (DEC-49): lesson D0.map — what a page mostly holds, asked only for the pages the adaptive
// sample chose. The answer is advisory: the local reading still reads every page.
import { z } from 'zod';
import { PageKind } from '../../../../../../contracts/document-map.js';
import type { LessonCard } from '../lesson.js';

/** One sampled page (the page's small picture is the item's image). */
export interface PageMapInput {
  page: number;
}

export interface PageMapOutput {
  kind: PageKind;
}

export const pageMapLesson: LessonCard<PageMapInput, PageMapOutput> = {
  id: 'D0.map',
  capability: 'map',
  level: 0,
  needs: 'vision',
  version: 1,
  question:
    'What does this page mostly hold? "questions" (numbered exam questions with options), ' +
    '"answer_key" (a list or grid of question numbers with their answers), "explanations" ' +
    '(answers explained in paragraphs), "cases" (clinical cases shared by questions), "cover", ' +
    '"contents", "notes" (study notes, no questions), "blank", "mixed" (two of these in ' +
    'comparable amounts), or "unknown". Reply the kind.',
  yesCues: [
    'questions: a number, a stem, then lettered options A, B, C…',
    'answer_key: many short "12. C" or "12-C" entries, often in a grid',
    'explanations: "Answer: C" followed by a paragraph of reasoning',
  ],
  noCues: [
    'a single printed answer under one question does not make an answer_key page',
    'a heading over questions does not make a contents page',
  ],
  schema: z.object({ kind: PageKind }),
  // The schema already limits the reply to the kinds: nothing more to check.
  check: () => null,
  reviewReason: 'page_kind_unclear',
};
