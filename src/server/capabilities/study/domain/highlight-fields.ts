import type { Snapshot } from '../../exam-rules/index.js';

/** What a learner may highlight on an item now (STU-04). */
export interface FieldView {
  snapshot: Snapshot;
  /** The shared case's text as this learner sees it; null when there is none. */
  caseText: string | null;
  /** Whether the solution, and with it the explanation, is shown yet. */
  solutionShown: boolean;
}

export type FieldText =
  { ok: true; text: string } | { ok: false; reason: 'not_shown' | 'invalid_value' };

/**
 * The stored text a highlight's offsets count into: the stem, the case, an option by letter, or
 * the explanation once shown. Offsets always count in this raw text, however it is laid out.
 */
export function fieldText(view: FieldView, field: string): FieldText {
  const { snapshot } = view;
  if (field === 'stem') return { ok: true, text: snapshot.stem };
  if (field === 'case') return view.caseText === null ? missing : { ok: true, text: view.caseText };
  if (field === 'explanation') {
    if (!view.solutionShown) return { ok: false, reason: 'not_shown' };
    return snapshot.explanation === null ? missing : { ok: true, text: snapshot.explanation };
  }
  const option = snapshot.options.find((o) => `option:${o.letter}` === field);
  return option ? { ok: true, text: option.text } : missing;
}

const missing: FieldText = { ok: false, reason: 'invalid_value' };

/** The fields a learner may see highlights on now: the explanation only once shown. */
export const visibleField = (field: string, solutionShown: boolean) =>
  solutionShown || field !== 'explanation';
