import type { Doubt, DraftQuestion, FileLines, LineRole } from '../contract.js';
import { answerUnowned, coverageCheck, keyUseFile, numberingCheck } from './file-checks.js';
import {
  answerInOptions,
  explanationHoldsQuestion,
  listIntoQuestion,
  optionHoldsOther,
  optionSequence,
  optionText,
} from './option-checks.js';
import { noGuide, type GuideAt } from '../../domain/document-map/guide.js';
import { chapterChecks } from './map-checks.js';
import { pictureCheck } from './picture-check.js';
import {
  caseLinkCheck,
  keyUseQuestion,
  numberCheck,
  openingCheck,
  partsInOrderCheck,
  stemCheck,
} from './question-checks.js';
import { median, type CheckContext } from './question-lines.js';
import { readingGaps } from './reading-gaps.js';

const QUESTION_CHECKS = [
  numberCheck,
  stemCheck,
  openingCheck,
  optionSequence,
  optionHoldsOther,
  answerInOptions,
  explanationHoldsQuestion,
  partsInOrderCheck,
  caseLinkCheck,
  keyUseQuestion,
];

/** M39 step 5: the generic checks (plan §4, A1), none of them tied to a kind of file. */
export function runChecks(
  file: FileLines,
  roles: LineRole[],
  questions: DraftQuestion[],
  guide: GuideAt = noGuide,
): Doubt[] {
  const lengths = questions.flatMap((q) => q.options.map((o) => optionText(file, o.lines).length));
  const byLine = new Map(roles.map((role) => [role.line, role]));
  const ctx: CheckContext = { file, medianOption: median(lengths), roles: byLine };
  const perQuestion = questions.flatMap((q, index) => [
    ...QUESTION_CHECKS.flatMap((check) => check(q, index, ctx)),
    ...pictureCheck(q, index, ctx, questions),
  ]);
  return [
    ...perQuestion,
    ...coverageCheck(roles, questions),
    ...chapterChecks(file, roles, questions, guide, numberingCheck(questions)),
    ...keyUseFile(roles),
    ...answerUnowned(roles, questions),
    ...listIntoQuestion(questions, file),
    ...readingGaps(file, questions),
  ];
}
