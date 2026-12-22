import type { ReactNode } from 'react';
import { useL } from '../../l10n.js';

/** The bar over a table with selected questions: how many, then what can be done with them. */
export function SelectionBar({ count, children }: { count: number; children: ReactNode }) {
  const l = useL();
  const label = l('Selected questions', 'الأسئلة المحددة');
  return (
    <div className="proto-bulk" role="region" aria-label={label}>
      <strong className="x-tnum">{l(`${count} selected`, `${count} محدد`)}</strong>
      {children}
    </div>
  );
}
