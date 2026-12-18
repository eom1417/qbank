import { z } from 'zod';

/**
 * One single-answer question as the triage models see it, never its key: its text, and what a
 * student sees with it before the reveal (A2): the shared case and the pictures (PNG, base64).
 */
export interface TriageQuestion {
  /** The question's place in its batch ("q1", "q2"…), echoed back by the model. */
  id: string;
  stem: string;
  options: readonly { letter: string; text: string }[];
  /** The case several questions share, as printed. */
  case?: string | null;
  /** The pictures shown before the reveal, never the explanation's. */
  pictures?: readonly string[];
}

/** Fields every triage reply item has: the question's id and a letter, or none. */
export const replyItem = {
  id: z.string().trim().min(1).max(20),
  answer: z.string().trim().max(2).nullable(),
};

/** Questions per model request: enough to save requests, few enough to keep answers careful. */
const BATCH_SIZE = 8;

export function batches<T>(items: readonly T[], size = BATCH_SIZE): T[][] {
  const out: T[][] = [];
  for (let start = 0; start < items.length; start += size)
    out.push(items.slice(start, start + size));
  return out;
}

const picturesOf = (item: { question: TriageQuestion } | TriageQuestion) =>
  ('question' in item ? item.question : item).pictures ?? [];

/**
 * Batches where a question with pictures goes alone, so each picture belongs to the one question
 * its request asks about; questions of text only share batches as before.
 */
export function contextBatches<T extends { question: TriageQuestion } | TriageQuestion>(
  items: readonly T[],
): T[][] {
  const pictured = items.filter((item) => picturesOf(item).length > 0);
  const plain = items.filter((item) => picturesOf(item).length === 0);
  return [...batches(plain), ...pictured.map((item) => [item])];
}

/** A request's parts: the prompt's text, then the pictures of the questions it asks about. */
export function partsOf(
  text: string,
  items: readonly ({ question: TriageQuestion } | TriageQuestion)[],
) {
  const images = items.flatMap(picturesOf).map((base64) => ({
    type: 'image' as const,
    mediaType: 'image/png' as const,
    base64,
  }));
  return [{ type: 'text' as const, text }, ...images];
}

/** A question and its options as plain text, for any triage prompt; its case comes first. */
export function questionBlock(question: TriageQuestion): string {
  const options = question.options.map((option) => `${option.letter}. ${option.text}`);
  const shown = question.pictures?.length ?? 0;
  return [
    ...(question.case ? [`[${question.id}] Case: ${question.case}`] : []),
    `[${question.id}] ${question.stem}`,
    ...(shown > 0 ? [`(${shown} picture(s) of this question follow the text.)`] : []),
    ...options,
  ].join('\n');
}

/** The model's letter, only when it names one of the question's real options. */
export function realLetter(question: TriageQuestion, letter: string | null): string | null {
  if (letter === null) return null;
  const upper = letter.trim().toUpperCase();
  return question.options.some((option) => option.letter === upper) ? upper : null;
}

/**
 * The same question with its options in reverse order and lettered again, so a second solver
 * does not share the first one's position bias; `back` maps a new letter to the original one.
 */
export function reversed(question: TriageQuestion) {
  const back = new Map<string, string>();
  const options = [...question.options].reverse().map((option, index) => {
    const letter = String.fromCharCode(65 + index);
    back.set(letter, option.letter);
    return { letter, text: option.text };
  });
  return { question: { ...question, options }, back };
}
