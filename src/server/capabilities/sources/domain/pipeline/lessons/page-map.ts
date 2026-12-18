// DEC-54 §3.3: lesson D0.map — how a sampled page prints its questions. The reply is closed
// enums only (the page's kind and its section pattern): structure, never question content. It is
// borne out locally before it directs anything (domain/document-map/evidence.ts).
import { z } from 'zod';
import { PageKind, SectionPattern } from '../../../../../../contracts/document-map.js';
import type { LessonCard } from '../lesson.js';

/** One sampled page: its own text (a text page) or its picture (a scanned page). */
export interface PageMapInput {
  page: number;
}

export interface PageMapOutput {
  kind: PageKind;
  pattern: SectionPattern | null;
}

export const pageMapLesson: LessonCard<PageMapInput, PageMapOutput> = {
  id: 'D0.map',
  capability: 'map',
  level: 0,
  needs: 'text',
  version: 2,
  question:
    'What does this page of a question book hold, and how does it print its questions? kind: ' +
    '"questions", "answer_key", "explanations" (answers explained by number), "cases", "cover", ' +
    '"contents", "notes", "blank", "mixed" or "unknown". pattern (null unless the page shows ' +
    'questions): questionStart "prefixed" ("Question: 2", "Q2"), "bare_number" ("2.") or ' +
    '"unnumbered"; questionRef "after_options" when a printed "Question: N" after the options ' +
    'names the question just read, else "none"; options "latin" (A B C), "lower" (a b c), ' +
    '"arabic" or "digits"; answer "inline" (a printed answer under each question), "key_table", ' +
    '"answer_section" or "none"; explanation "after_answer", "answer_section" or "none"; media ' +
    '"in_question", "in_explanation", "both" or "none". Describe only what is printed.',
  yesCues: [
    'questions: a number, a stem, then lettered options A, B, C…',
    'answer_key: many short "12. C" or "12-C" entries, often in a grid',
    'explanations: "12. C) …" followed by a paragraph of reasoning, with no options',
  ],
  noCues: [
    'a single printed answer under one question does not make an answer_key page',
    'a numbered list inside an explanation is not a question start',
  ],
  schema: z.object({ kind: PageKind, pattern: SectionPattern.nullable() }),
  // The schema limits the reply to the enums; the map bears the pattern out on the page's words.
  check: () => null,
  reviewReason: 'page_kind_unclear',
};
