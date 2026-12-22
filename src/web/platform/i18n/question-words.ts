import { useCallback, useMemo } from 'react';
import { fill } from './fill.js';
import { useI18n } from './i18n.js';
import { numberRanges } from './number-ranges.js';

/** A question's number as its book prints it: "Q 58", "س 58". */
function usePrintedNumber() {
  const { t } = useI18n();
  return useCallback((n: number) => fill(t('xr.q.no'), { n }), [t]);
}

/** The words the reading column needs around a question, in the reader's language. */
export function useQuestionWords() {
  const { t } = useI18n();
  const printed = usePrintedNumber();
  return useMemo(
    () => ({
      printed,
      /** "Questions 3–5": which of the session's questions share a case. */
      caseQuestions: (numbers: readonly number[]) =>
        fill(t('xr.case.questions'), { range: numberRanges(numbers) }),
    }),
    [t, printed],
  );
}
