import { eligibilityOf, type QuestionContent, type ReviewReason } from './imported.js';

/** What the AI triage (DEC-33) decided for one saved question. */
export interface TriageChange extends QuestionContent {
  /** The file's answer, when the AI overturned it (DEC-16). */
  fileAnswer: string | null;
  /** The deciding reason, shown with the answer. */
  aiNote: string | null;
  /** The AI settled the answer (true), left it to a person (false), or did not check it (null). */
  settled: boolean | null;
  /** Whether the AI organized or improved the text (DEC-04, DEC-34). */
  improved: boolean;
  /** What the AI changed (`polished`, `options_added`, `answer_verified`…), for badges. */
  changes: string[];
  /**
   * The text checks run again on the question as it now is (M41): `reasons` are the ones those
   * checks decide, `found` what they found. A reason they decide is never kept from before.
   */
  rechecked: { reasons: ReadonlySet<ReviewReason>; found: readonly ReviewReason[] };
}

/**
 * Doubts about the answer that a settled triage answers. Two sources that disagree are not among
 * them, nor is a picture that was not kept: the solvers never saw either (A1).
 */
const ANSWER_DOUBTS: ReadonlySet<ReviewReason> = new Set([
  'no_answer',
  'ai_suggested',
  'ai_disagrees',
  'ai_read',
]);

/** Doubts about the text that an improvement answers (the proven defects are checked again). */
const TEXT_DOUBTS: ReadonlySet<ReviewReason> = new Set([
  'empty_stem',
  // The improver read the text again against the page's words.
  'ai_read',
]);

/** Doubts an unchecked answer still answers: the question has one now. */
const answeredUnchecked = (reason: ReviewReason, change: TriageChange) =>
  change.settled === null && change.answers.length > 0 && reason === 'no_answer';

/**
 * The second signal (Q85): solvers that agree with an answer the rules found in the file. An
 * answer an AI read or gave has no first signal to add to.
 */
const secondSignal = (reason: ReviewReason, change: TriageChange) =>
  reason === 'single_signal' &&
  change.settled === true &&
  change.provenance === 'source' &&
  !change.evidence?.startsWith('ai_');

/** A disputed answer stays disputed, whichever side the solvers take. */
const answersDoubt = (reason: ReviewReason, change: TriageChange) =>
  change.settled === true && change.provenance !== 'conflict' && ANSWER_DOUBTS.has(reason);

/** A reason the triage answered: an answer doubt it settled, a text doubt it rewrote away. */
const answered = (reason: ReviewReason, change: TriageChange) =>
  answersDoubt(reason, change) ||
  secondSignal(reason, change) ||
  answeredUnchecked(reason, change) ||
  (change.improved && TEXT_DOUBTS.has(reason)) ||
  (reason === 'essay' && change.kind === 'mcq');

/** An AI's answer waits for the user, and says when it is not the file's (DEC-33). */
function suggestion(change: TriageChange): ReviewReason[] {
  if (change.provenance !== 'ai_suggested' || change.answers.length === 0) return [];
  const disagrees = change.fileAnswer !== null && !change.answers.includes(change.fileAnswer);
  return disagrees ? ['ai_suggested', 'ai_disagrees'] : ['ai_suggested'];
}

/** What still needs a person after the triage: an unsettled answer, too few options. */
function remaining(change: TriageChange): ReviewReason[] {
  const mcq = change.kind === 'mcq';
  if (change.improved && mcq && change.options.length < 2) return ['too_few_options'];
  if (change.settled !== false) return suggestion(change);
  if (change.answers.length > 0) return [...suggestion(change), 'ai_disagrees'];
  return mcq ? ['no_answer'] : [];
}

/** The review reasons after the triage: what it answered goes, what remains is real. */
function reasonsAfterTriage(
  previous: readonly ReviewReason[],
  change: TriageChange,
): ReviewReason[] {
  const { reasons, found } = change.rechecked;
  const kept = previous.filter((reason) => !reasons.has(reason) && !answered(reason, change));
  return [...new Set([...kept, ...found, ...remaining(change)])];
}

/** The row values for a triaged question; its status follows from the one eligibility rule. */
export function triagedValues(
  previous: { reasons: readonly ReviewReason[]; changes: readonly string[] },
  change: TriageChange,
) {
  const reasons = reasonsAfterTriage(previous.reasons, change);
  return {
    ai_changes: [...new Set([...previous.changes, ...change.changes])],
    kind: change.kind,
    stem: change.stem,
    options: JSON.stringify(change.options),
    answer_letter: change.answers[0] ?? null,
    answer_letters: change.answers,
    answer_provenance: change.provenance,
    answer_evidence: change.evidence,
    file_answer: change.fileAnswer,
    ai_note: change.aiNote,
    review_reasons: reasons,
    status: eligibilityOf({ ...change, reasons, aiAccepted: false }),
  };
}

/** A saved question's status under today's rule, for a question the triage left as it was. */
export function statusNow(row: {
  kind: 'mcq' | 'essay';
  answer_letters: string[];
  answer_provenance: QuestionContent['provenance'];
  review_reasons: string[];
  ai_answer_accepted_at: Date | null;
}) {
  return eligibilityOf({
    kind: row.kind,
    answers: row.answer_letters,
    provenance: row.answer_provenance,
    reasons: row.review_reasons,
    aiAccepted: row.ai_answer_accepted_at !== null,
  });
}
