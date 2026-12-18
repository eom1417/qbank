import type { SectionPattern } from '../../../../../contracts/document-map.js';
import type { OptionSystem } from '../labels.js';
import type { PageSignals } from './survey-signals.js';

// DEC-54 §3.2, §3.5: a section's pattern from its pages' own signals, and the local check of a
// pattern the AI proposed. A pattern stands only on clear evidence; otherwise it is null and the
// generic rules read the section (never a guess).

/** One form must hold at least this share of what it competes with to be the section's. */
const DOMINANT = 0.8;
/** Fewer question starts than this are no evidence of a repeating pattern. */
const MIN_STARTS = 2;

/** A section's signals added up. */
export type SectionSignals = Omit<PageSignals, 'page'>;

export function sumSignals(pages: readonly PageSignals[]): SectionSignals {
  const total = (pick: (page: PageSignals) => number) => pages.reduce((n, p) => n + pick(p), 0);
  const options: SectionSignals['options'] = {};
  for (const page of pages)
    for (const [system, n] of Object.entries(page.options) as [OptionSystem, number][])
      options[system] = (options[system] ?? 0) + n;
  return {
    lines: total((p) => p.lines),
    prefixed: pages.flatMap((p) => p.prefixed),
    bare: pages.flatMap((p) => p.bare),
    refs: total((p) => p.refs),
    options,
    firstOptions: total((p) => p.firstOptions),
    answers: total((p) => p.answers),
    keyLines: total((p) => p.keyLines),
    openings: total((p) => p.openings),
    keyHeading: pages.some((p) => p.keyHeading),
    answerNumbers: pages.flatMap((p) => p.answerNumbers),
    afterAnswer: total((p) => p.afterAnswer),
    pictures: {
      inQuestion: total((p) => p.pictures.inQuestion),
      inExplanation: total((p) => p.pictures.inExplanation),
    },
  };
}

/** How questions start: printed labels, bare numbers, or none with a reference after options. */
function startOf(s: SectionSignals): SectionPattern['questionStart'] | null {
  if (s.prefixed.length >= MIN_STARTS) return 'prefixed';
  if (s.refs >= MIN_STARTS) return 'unnumbered';
  const bareQuestions = s.bare.length >= MIN_STARTS + 1 && s.firstOptions >= MIN_STARTS + 1;
  const matched = Math.min(s.bare.length, s.firstOptions) / Math.max(s.bare.length, 1);
  return bareQuestions && matched >= DOMINANT ? 'bare_number' : null;
}

/** The option system nearly every option uses. */
function systemOf(s: SectionSignals): OptionSystem | null {
  const counts = Object.entries(s.options) as [OptionSystem, number][];
  const all = counts.reduce((n, [, c]) => n + c, 0);
  const [top] = counts.sort((a, b) => b[1] - a[1]);
  return top && all > 0 && top[1] / all >= DOMINANT ? top[0] : null;
}

const startsOf = (s: SectionSignals) => Math.max(s.prefixed.length + s.refs, s.firstOptions, 1);

function answerOf(s: SectionSignals, later: SectionSignals | null): SectionPattern['answer'] {
  if (s.answers / startsOf(s) >= DOMINANT) return 'inline';
  if (later && later.keyLines > 0) return 'key_table';
  if (later && later.openings > 0) return 'answer_section';
  return 'none';
}

function mediaOf(s: SectionSignals): SectionPattern['media'] {
  const { inQuestion, inExplanation } = s.pictures;
  if (inQuestion > 0 && inExplanation > 0) return 'both';
  if (inQuestion > 0) return 'in_question';
  return inExplanation > 0 ? 'in_explanation' : 'none';
}

/**
 * The pattern of a section of questions from its own signals, `later` being the answer section
 * printed after it, if any. Null when the evidence does not settle how its questions start or
 * how their options are lettered.
 */
export function patternOf(s: SectionSignals, later: SectionSignals | null): SectionPattern | null {
  const questionStart = startOf(s);
  const options = systemOf(s);
  if (!questionStart || !options) return null;
  const answer = answerOf(s, later);
  const explanation =
    answer === 'inline' ? (s.afterAnswer > 0 ? 'after_answer' : 'none') : 'answer_section';
  return {
    questionStart,
    questionRef: s.refs >= MIN_STARTS ? 'after_options' : 'none',
    options,
    answer,
    explanation: answer === 'none' ? 'none' : explanation,
    media: mediaOf(s),
  };
}

/**
 * Whether the section's own words bear out a proposed pattern (the AI's): its question start,
 * its option letters and an inline answer must each be found there. A scanned section with no
 * words read cannot bear anything out.
 */
export function bornOut(pattern: SectionPattern, s: SectionSignals): boolean {
  const starts = {
    prefixed: s.prefixed.length > 0,
    bare_number: s.bare.length > 0,
    unnumbered: pattern.questionRef !== 'after_options' || s.refs > 0,
  }[pattern.questionStart];
  const options = (s.options[pattern.options] ?? 0) > 0;
  const answer = pattern.answer !== 'inline' || s.answers > 0;
  return starts && options && answer;
}
