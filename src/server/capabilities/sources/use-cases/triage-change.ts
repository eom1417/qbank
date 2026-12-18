import type { TriageChange } from '../../questions/index.js';
import { DEFECT_REASONS, defectsOf } from '../domain/defects.js';
import { printedInText } from '../domain/triage/printed-answer.js';
import { withoutOption } from '../domain/triage/reshape.js';
import type { Triaged } from './triage-answers.js';
import { shown, type Shown, type Work } from './triage-work.js';

type Answer = Pick<TriageChange, 'answers' | 'provenance' | 'evidence' | 'fileAnswer' | 'settled'>;

/** An answer the AI gave, over none or over the file's: its suggestion (DEC-33). */
const suggested = (letter: string, evidence: string, fileAnswer: string | null): Answer => ({
  answers: [letter],
  provenance: 'ai_suggested',
  evidence,
  fileAnswer,
  settled: true,
});

/**
 * The question keeps the answer it had and where that answer came from: solvers that agree add
 * a check, never a source, and solvers that do not leave it to a person.
 */
function kept(work: Work, view: Shown, settled: boolean): Answer {
  if (view.printed) return { ...fromText(work, view), settled };
  const { answer_provenance, answer_evidence, file_answer } = work.row;
  return {
    answers: view.file ? [view.file] : [],
    provenance: view.file ? answer_provenance : 'missing',
    evidence: view.file ? answer_evidence : null,
    fileAnswer: file_answer,
    settled,
  };
}

/** The answer the organizer found in the question's own text: the file's when the rules agree. */
function fromText(work: Work, view: Shown): Omit<Answer, 'settled'> {
  const { stem, explanation, file_answer } = work.row;
  const printed = work.improved !== null && printedInText(work.improved, [stem, explanation]);
  return {
    answers: view.file ? [view.file] : [],
    provenance: printed ? 'source' : 'ai_suggested',
    evidence: printed ? 'explanation' : 'ai_read',
    fileAnswer: file_answer,
  };
}

/** The file's own answer, shown beside the AI's; an earlier suggestion is not the file's. */
const fileAnswerBeside = (work: Work, letter: string) =>
  ['source', 'conflict'].includes(work.row.answer_provenance) ? letter : work.row.file_answer;

/** One verified question's new answer, from its outcome (DEC-16, DEC-33). */
function answerOf(work: Work, view: Shown, triaged: Triaged): Answer {
  const outcome = triaged.outcome;
  if (outcome.kind === 'answered') return suggested(outcome.letter, `ai_${outcome.how}`, null);
  if (outcome.kind === 'corrected')
    return suggested(outcome.letter, 'ai_corrected', fileAnswerBeside(work, outcome.fileLetter));
  return kept(work, view, outcome.kind !== 'unsettled');
}

/** The answer of a question nobody verified: the one it had, in the improved letters. */
const unchecked = (work: Work, view: Shown): Answer => ({
  ...kept(work, view, true),
  settled: null,
});

const VERDICT_BADGES: Record<string, string> = {
  confirmed: 'answer_verified',
  answered: 'answer_suggested',
  bad_option: 'answer_verified',
  corrected: 'answer_corrected',
};

/** What the AI changed, for the question's badges. */
function badgesOf(work: Work, view: Shown, triaged: Triaged | undefined, polish: boolean) {
  const badges: string[] = [];
  const improved = work.improved;
  const textChanged =
    improved !== null &&
    (view.stem !== work.row.stem ||
      JSON.stringify(view.options) !== JSON.stringify(work.row.options));
  if (textChanged) badges.push(polish ? 'polished' : 'organized');
  if (improved && improved.added.size > 0) badges.push('options_added');
  if (view.printed) badges.push('answer_from_text');
  const verdict = triaged ? VERDICT_BADGES[triaged.outcome.kind] : undefined;
  if (verdict) badges.push(verdict);
  return badges;
}

/** The deciding reason: the judge's, or the first solver's. */
const noteOf = (triaged: Triaged) => triaged.judge?.why || triaged.first.why || null;

/** The proven defects of the question as it now reads (M41), never inherited from before. */
export const defectsNow = (work: Work, view: Shown, kind: 'mcq' | 'essay' = work.row.kind) =>
  defectsOf({
    kind,
    stem: view.stem,
    options: view.options,
    answers: work.row.answer_letters,
    explanation: work.row.explanation,
  });

/** The change for one question: its (improved) text, its answer, and what the AI changed. */
export function changeOf(work: Work, triaged: Triaged | undefined, polish: boolean): TriageChange {
  const bad = triaged?.outcome.kind === 'bad_option' ? triaged.outcome.letter : null;
  const improved = work.improved && bad ? withoutOption(work.improved, bad) : work.improved;
  const settledWork = { ...work, improved };
  const view = shown(settledWork);
  const answer = triaged ? answerOf(settledWork, view, triaged) : unchecked(settledWork, view);
  const kind = view.options.length > 0 ? 'mcq' : work.row.kind;
  return {
    kind,
    rechecked: { reasons: DEFECT_REASONS, found: defectsNow(work, view, kind) },
    stem: view.stem,
    options: view.options,
    improved: improved !== null,
    aiNote: triaged ? noteOf(triaged) : work.row.ai_note,
    changes: badgesOf(settledWork, view, triaged, polish),
    ...answer,
  };
}
