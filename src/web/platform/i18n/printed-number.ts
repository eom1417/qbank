import { useCallback } from 'react';
import { fill } from './fill.js';
import { useI18n } from './i18n.js';

/** A question's number as its book prints it: "Q 58", "س 58". */
export function usePrintedNumber() {
  const { t } = useI18n();
  return useCallback((n: number) => fill(t('xr.q.no'), { n }), [t]);
}
