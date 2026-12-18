// A1: a question that points at a picture it was not given cannot be answered as printed, by a
// student or by an AI. Only words that point at a picture on the page count ("the ECG shown",
// "in this image"); one that only names an examination ("an X-ray shows effusion") does not.
import type { PipelineQuestion } from './question.js';

const PICTURE =
  '(?:images?|pictures?|photos?|photographs?|figures?|diagrams?|x-?rays?|radiographs?|ecgs?|ekgs?|tracings?|rhythm strips?|ct(?: scans?)?|mri(?: scans?)?|ultrasounds?|scans?)';
/** What an option or a finding is called, so "the following ECG changes" names no picture. */
const NOT_FINDINGS = '(?! (?:findings?|changes?|features?|patterns?|signs?|abnormalit))';

const POINTS_AT: readonly RegExp[] = [
  new RegExp(`\\b${PICTURE} (?:is |are |was |as )?(?:shown|below|attached|depicted)\\b`, 'i'),
  new RegExp(
    `\\b(?:shown|depicted|pictured) (?:in|on|by) (?:the|this|these) (?:\\w+ )?${PICTURE}\\b`,
    'i',
  ),
  new RegExp(
    `(?<!of )\\b(?:the|this|these) (?:following|attached|accompanying) (?:\\w+ )?${PICTURE}\\b${NOT_FINDINGS}`,
    'i',
  ),
  /\b(?:in|on|see|from) (?:the|this) (?:image|picture|photo|photograph|figure)\b/i,
  // A book's own reference in brackets: "(Figure)", "( Figure 2)", "(see Figures 1 and 2)",
  // "(Figure 1, Figure 2)" (M50).
  /\(\s*(?:see\s+)?(?:figures?|images?|pictures?)(?:\s+\d+[a-z]?)?(?:\s*(?:,|and|&)\s*(?:(?:figures?|images?|pictures?)\s+)?\d+[a-z]?)*\s*\)/i,
  // "shown in Figure 1", "seen in the Figure": a picture the book prints for the question.
  /\b(?:shown|depicted|presented|illustrated|seen) in (?:the )?(?:figures?|images?|pictures?)\b/i,
  /(?:الصورة|الصور|الشكل|التخطيط|الأشعة) (?:التالية|التالي|أدناه|المرفقة|المرفق|الموضحة|الموضح)/,
  /في (?:هذه )?(?:الصورة|الشكل)/,
];

/** The question or its case points at a picture, and none was found for either. */
export function missingPicture(question: PipelineQuestion): boolean {
  if (question.pictures.some((picture) => picture.placement !== 'explanation')) return false;
  const words = `${question.caseText ?? ''}\n${question.stem}`.replace(/[^\S\n]+/g, ' ');
  return POINTS_AT.some((pattern) => pattern.test(words));
}
