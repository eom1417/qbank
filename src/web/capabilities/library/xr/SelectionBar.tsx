import type { ReactNode } from 'react';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

/** The bar over a table with selected questions: how many, then what can be done with them. */
export function SelectionBar({ count, children }: { count: number; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="x-bulk" role="region" aria-label={t('xr.qb.selectedLabel')}>
      <strong className="x-tnum">{fill(t('xr.qb.selected'), { n: count })}</strong>
      {children}
    </div>
  );
}
