import type { Locale } from '../../../contracts/identity.js';
import { fill } from './fill.js';
import type { MessageKey } from './i18n.js';

/** What a counted phrase needs from `useI18n()`. */
export interface Speaker {
  locale: Locale;
  t(key: MessageKey): string;
}

/** "1 question", "6 questions", "سؤالان": the counted noun by the language's plural rules. */
export const questionCount = ({ locale, t }: Speaker, n: number): string =>
  fill(t(`xr.count.questions.${new Intl.PluralRules(locale).select(n)}`), { n });
