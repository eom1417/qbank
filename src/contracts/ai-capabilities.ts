import { z } from 'zod';

/**
 * The AI features of an import (DEC-34, A2): each is chosen on its own, and one left out is off.
 * Without any of them the chosen AI is sent nothing.
 */
export const Enhancements = z
  .object({
    /** Two blind solvers and a judge settle every answer (DEC-33). */
    verifyAnswers: z.boolean(),
    /** Questions with fewer options get plausible wrong ones up to this many; 0 is off. */
    completeOptions: z.union([z.literal(0), z.literal(3), z.literal(4), z.literal(5)]),
    /** Spelling, grammar and clarity, never what is asked (guarded). */
    polishText: z.boolean(),
    /** A topic review with real sources for incomplete or unclear questions. */
    topicReview: z.boolean(),
    /** A short note on why each option is right or wrong, for every question. */
    explainOptions: z.boolean(),
    /** A separate note when the book's answer follows an older guideline (DEC-16). */
    updateNotes: z.boolean(),
    /** Chapter, topic and difficulty suggestions. */
    classify: z.boolean(),
    /** Questions that ask the same thing in other words, across the bank. */
    duplicates: z.boolean(),
    /**
     * M39 (Q135): the AI helps the detection where its checks doubt (the roles of those lines).
     * A2: every choice below is its own; absent (an older job) is off, never implied.
     */
    improveCapture: z.boolean().optional(),
    /** OCR spelling fixes on lines the OCR read; works with the detection's help off. */
    ocrCorrection: z.boolean().optional(),
    /** Hand marks read from the page image. */
    readMarks: z.boolean().optional(),
    /** Questions rebuilt from the source's own evidence (pictures of text, whole pages). */
    recoverSource: z.boolean().optional(),
    /** The question's own words put in their places (stem, options, a printed answer). */
    organize: z.boolean().optional(),
    /** Spelling only (polishing includes it). */
    spelling: z.boolean().optional(),
    /** How the document map is made (B); local when absent. */
    mapping: z.enum(['local', 'hybrid', 'ai']).optional(),
  })
  .strict();
export type Enhancements = z.infer<typeof Enhancements>;

/** What the owner chose by default (DEC-34). */
export const DEFAULT_ENHANCEMENTS: Enhancements = {
  verifyAnswers: true,
  completeOptions: 4,
  polishText: true,
  topicReview: true,
  explainOptions: false,
  updateNotes: false,
  classify: false,
  duplicates: false,
  improveCapture: true,
  ocrCorrection: true,
  readMarks: true,
  recoverSource: true,
  organize: true,
  mapping: 'hybrid',
};

/** Organizing only: the AI changes no content. */
export const NO_ENHANCEMENTS: Enhancements = {
  verifyAnswers: false,
  completeOptions: 0,
  polishText: false,
  topicReview: false,
  explainOptions: false,
  updateNotes: false,
  classify: false,
  duplicates: false,
};

/** An upload's enhancements, sent as one JSON form field: none when absent, null when invalid. */
export function enhancementsOf(field: string | undefined): Enhancements | null {
  if (field === undefined) return NO_ENHANCEMENTS;
  try {
    const parsed = Enhancements.safeParse(JSON.parse(field));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

// A2: every AI feature is a capability of its own, chosen on its own. A request names the one it
// serves, and is sent only when the job (or the user's own action) allows that capability.

export const AiCapability = z.enum([
  /** Document mapping: page kinds, sections, numbering (B). */
  'map',
  /** Help where the detection's checks doubt: the roles of those lines. */
  'detect',
  /** OCR spelling fixes on lines the OCR read, never a digit, unit or negation. */
  'ocr',
  /** Hand marks read from the page image. */
  'marks',
  /** Questions rebuilt from the source's own evidence (pictures of text, whole pages). */
  'recover',
  /** The question's own words put in their places: stem, options, the answer it prints. */
  'organize',
  /** Spelling only. */
  'spelling',
  /** Spelling, grammar and clarity, guarded. */
  'polish',
  /** New wrong options up to a chosen number. */
  'distractors',
  /** Blind solvers and a judge on the answer. */
  'verify',
  /** Chapter, topic and difficulty. */
  'classify',
  /** A note on each option. */
  'explain',
  /** A researched topic review. */
  'topicReview',
  /** A note when the book's answer follows an older guideline. */
  'updates',
  /** Questions that ask the same thing in other words. */
  'duplicates',
  /** The user's own actions, each authorized by that action alone. */
  'fix',
  'tutor',
  'connection',
  /** The scheduled measurement of the approved models: opt-in only. */
  'measure',
]);
export type AiCapability = z.infer<typeof AiCapability>;

/** How the document map is made (B): without AI, local then AI where it doubts, or AI first. */
export const MappingStrategy = z.enum(['local', 'hybrid', 'ai']);
export type MappingStrategy = z.infer<typeof MappingStrategy>;

/** The capabilities an import may use, each from its own choice; absent is off (A2). */
export function importPermits(enhance: Enhancements): ReadonlySet<AiCapability> {
  const chosen: [AiCapability, boolean | undefined][] = [
    ['map', enhance.mapping !== undefined && enhance.mapping !== 'local'],
    ['detect', enhance.improveCapture],
    ['ocr', enhance.ocrCorrection],
    ['marks', enhance.readMarks],
    ['recover', enhance.recoverSource],
    ['organize', enhance.organize],
    ['spelling', enhance.spelling],
    ['polish', enhance.polishText],
    ['distractors', enhance.completeOptions > 0],
    ['verify', enhance.verifyAnswers],
    ['classify', enhance.classify],
    ['explain', enhance.explainOptions],
    ['topicReview', enhance.topicReview],
    ['updates', enhance.updateNotes],
    ['duplicates', enhance.duplicates],
  ];
  return new Set(chosen.flatMap(([capability, on]) => (on === true ? [capability] : [])));
}
