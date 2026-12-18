import type { MappedPage, SectionPattern } from '../../../../../contracts/document-map.js';
import { bornOut, patternOf, sumSignals } from './patterns.js';
import type { BareSection, SectionEvidence } from './sections.js';
import type { PageSignals } from './survey-signals.js';

// DEC-54 §3.2–3.5: where a section's pattern comes from. Locally, from its pages' own signals;
// from the AI, the pattern it proposed for the sampled pages, standing only where the section's
// own words bear it out. Both give the same evidence to the one map builder.

const within = (section: BareSection) => (page: { page: number }) =>
  page.page >= section.from && page.page <= section.to;

const signalsIn = (signals: readonly PageSignals[], section: BareSection | undefined) =>
  section ? sumSignals(signals.filter(within(section))) : null;

const ANSWERS = new Set(['answer_key', 'explanations']);

/** An answer section's printed numbers go back somewhere inside it: it answers several chapters. */
function restartsWithin(signals: readonly PageSignals[], section: BareSection): boolean {
  const numbers = signals.filter(within(section)).flatMap((page) => page.answerNumbers);
  if (numbers.length === 0) return true;
  return numbers.some((n, index) => index > 0 && n <= (numbers[index - 1] ?? 0));
}

/** The pattern each section's own words show (local mapping). */
export function localEvidence(signals: readonly PageSignals[]): SectionEvidence {
  return {
    patternFor: (section, next) => {
      const later = next && ANSWERS.has(next.kind) ? signalsIn(signals, next) : null;
      return patternOf(sumSignals(signals.filter(within(section))), later);
    },
    restartsWithin: (section) => restartsWithin(signals, section),
  };
}

/** The pattern most of a section's sampled pages were given. */
function proposedFor(section: BareSection, proposals: ReadonlyMap<number, SectionPattern>) {
  const votes = new Map<string, { pattern: SectionPattern; n: number }>();
  for (const [page, pattern] of proposals) {
    if (!within(section)({ page })) continue;
    const key = JSON.stringify(pattern);
    votes.set(key, { pattern, n: (votes.get(key)?.n ?? 0) + 1 });
  }
  return [...votes.values()].sort((a, b) => b.n - a.n)[0]?.pattern ?? null;
}

/**
 * The AI's proposed patterns, kept for a section only where its own words bear them out; a
 * section it gave none, or one not borne out, falls to `fallback` (hybrid) or stays unsettled.
 */
export function proposedEvidence(
  signals: readonly PageSignals[],
  proposals: ReadonlyMap<number, SectionPattern>,
  fallback: SectionEvidence | null,
): SectionEvidence {
  return {
    patternFor: (section, next) => {
      const proposed = proposedFor(section, proposals);
      const own = sumSignals(signals.filter(within(section)));
      if (proposed && bornOut(proposed, own)) return proposed;
      return fallback?.patternFor(section, next) ?? null;
    },
    restartsWithin: (section) => restartsWithin(signals, section),
  };
}

/** The pages a section of a map covers (for the reader and the checks). */
export const pagesOf = (pages: readonly MappedPage[], section: BareSection) =>
  pages.filter(within(section)).map((page) => page.page);
