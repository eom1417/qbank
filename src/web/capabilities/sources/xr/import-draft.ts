import { NO_ENHANCEMENTS, type Enhancements } from '../../../../contracts/ai-capabilities.js';
import type { SourceType } from '../../../../contracts/sources.js';

// S-15: the import center's draft, before anything is sent: chosen files checked as the server
// would, the source kind and page range, and the AI capabilities, each off until chosen.

/** The AI capabilities an import offers, each its own switch (DEC-48/54, A2). */
export const CAPABILITIES = [
  'mapping',
  'reading',
  'correction',
  'organisation',
  'missing-answer',
  'verify',
  'explain',
  'classify',
] as const;
export type Capability = (typeof CAPABILITIES)[number];

/** What each switch turns on in the import's enhancements; nothing else is ever implied. */
const TURNS_ON: Record<Capability, Partial<Enhancements>> = {
  mapping: { mapping: 'hybrid' },
  reading: { recoverSource: true },
  correction: { ocrCorrection: true },
  organisation: { organize: true },
  'missing-answer': { findAnswer: true },
  verify: { verifyAnswers: true },
  explain: { explainOptions: true },
  classify: { classify: true },
};

/** The enhancements of the chosen capabilities; none chosen sends the AI nothing. */
export const enhancementsOf = (chosen: readonly Capability[]): Enhancements =>
  chosen.reduce<Enhancements>((all, c) => ({ ...all, ...TURNS_ON[c] }), {
    ...NO_ENHANCEMENTS,
    mapping: 'local',
  });

export type SourceKind = 'book' | 'notes' | 'exam' | 'answers';

const SOURCE_TYPES: Record<SourceKind, SourceType> = {
  book: 'question_bank',
  notes: 'lecture_notes',
  exam: 'past_exam',
  answers: 'answer_key',
};
export const sourceTypeOf = (kind: SourceKind) => SOURCE_TYPES[kind];

/** "12–80", "12-80" or "12": the pages to read; empty is all; null when it is not a range. */
export function pagesOf(text: string): { pageFrom: string; pageTo: string } | null {
  const value = text.trim();
  if (value === '') return { pageFrom: '', pageTo: '' };
  const match = /^(\d{1,5})\s*(?:[-–—]\s*(\d{1,5}))?$/.exec(value);
  if (!match) return null;
  const from = Number(match[1]);
  const to = match[2] === undefined ? from : Number(match[2]);
  if (from < 1 || to < from) return null;
  return { pageFrom: String(from), pageTo: String(to) };
}

/** PDF files go as they are and images as one-page PDFs; anything else is refused here. */
export const isImportable = (name: string) => /\.pdf$/i.test(name) || isImage(name);

/** A picture of a page (a photo, a scan), by its name. */
export const isImage = (name: string) => /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(name);

/** The book's edition year as typed (M42): empty keeps the server's own; null when invalid. */
export function yearOf(text: string): { year: number | null } | null {
  const value = text.trim();
  if (value === '') return { year: null };
  if (!/^\d{4}$/.test(value)) return null;
  const year = Number(value);
  return year >= 1950 && year <= 2100 ? { year } : null;
}
