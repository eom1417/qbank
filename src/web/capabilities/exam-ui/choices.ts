import type { MessageKey } from '../../platform/i18n/i18n.js';
import { optionTextStart } from './rich-text.js';

interface Option {
  letter: string;
  label: string;
  text: string;
}

/** The right answers and what was chosen, once the server has revealed them. */
export interface Reveal {
  answers: readonly string[];
  chosen: readonly string[];
}

/**
 * An option as a question card shows it (DF-17): its label apart, in bold, and its own words
 * without a repeated letter. Its identity stays its letter (`value`).
 */
export interface CardChoice {
  value: string;
  letter: string;
  text: string;
  /** Where the shown words start in the stored text (offsets of highlights count from 0). */
  from: number;
  mark?: 'right' | 'wrong' | undefined;
  markLabel?: string | undefined;
}

/** Right answers are marked only once they are known (UAT-041); before that, plain options. */
export function markedChoices(
  options: readonly Option[],
  reveal: Reveal | null,
  t: (key: MessageKey) => string,
): CardChoice[] {
  const right = new Set(reveal?.answers ?? []);
  const chosen = new Set(reveal?.chosen ?? []);
  return options.map((o) => {
    const mark: CardChoice['mark'] = right.has(o.letter)
      ? 'right'
      : chosen.has(o.letter)
        ? 'wrong'
        : undefined;
    return {
      value: o.letter,
      letter: o.label.trim() || o.letter,
      text: o.text,
      from: optionTextStart(o),
      mark: reveal ? mark : undefined,
      markLabel: mark && t(`study.mark.${mark}`),
    };
  });
}
