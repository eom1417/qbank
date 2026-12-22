import type {
  EditQuestionRequest,
  PageCheckedReason,
  QuestionResponse,
} from '../../../../contracts/questions.js';

// S-18: the editor's draft of one question and the edit it sends: only what changed, as one new
// version (BE-17), with the reasons the owner checked against the page (BE-18).

export interface Draft {
  stem: string;
  options: string[];
  /** One key letter, or null when the book printed none. */
  answer: string | null;
  explanation: string;
}

export const letter = (i: number) => String.fromCharCode(65 + i);

export const draftOf = (q: QuestionResponse): Draft => ({
  stem: q.stem,
  options: q.options.map((o) => o.text),
  answer: q.answers[0] ?? null,
  explanation: q.explanation ?? '',
});

/** The key after option `i` is removed: cleared if it was that option, shifted if later. */
export function keyAfter(answer: string | null, i: number) {
  const at = answer === null ? -1 : answer.charCodeAt(0) - 65;
  if (at === i) return null;
  return at > i ? letter(at - 1) : answer;
}

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/** The edit: the version it starts from, the fields that changed, and the checked reasons. */
export function editOf(
  q: QuestionResponse,
  draft: Draft,
  resolve: readonly PageCheckedReason[],
): EditQuestionRequest {
  const start = draftOf(q);
  return {
    expectedVersion: q.version,
    ...(draft.stem !== start.stem ? { stem: draft.stem } : {}),
    ...(same(draft.options, start.options)
      ? {}
      : { options: draft.options.map((text, i) => ({ letter: letter(i), text })) }),
    ...(draft.answer !== start.answer ? { answers: draft.answer ? [draft.answer] : [] } : {}),
    ...(draft.explanation.trim() !== start.explanation.trim()
      ? { explanation: draft.explanation.trim() || null }
      : {}),
    ...(resolve.length > 0 ? { resolveReasons: [...resolve] } : {}),
  };
}

/** Whether the draft differs from the saved question. */
export const isDirty = (q: QuestionResponse, draft: Draft) =>
  Object.keys(editOf(q, draft, [])).length > 1;

/** A filled draft settles its own missing parts: an answer, and two options with text. */
export function settledByFields(draft: Draft) {
  const filled = draft.options.filter((o) => o.trim() !== '').length;
  return {
    'missing-answer': draft.answer !== null,
    'missing-options': filled >= 2,
  };
}
