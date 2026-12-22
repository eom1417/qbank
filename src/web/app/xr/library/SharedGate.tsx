import type { ReactNode } from 'react';
import { useSharedBanks, type SharedBank } from '../../../capabilities/library/xr/SharedBanks.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Lock } from '../../../design-system/components/xr/core/icons.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

interface SharedGateProps {
  bankId: string;
  children(bank: SharedBank): ReactNode;
}

/** A page of a bank shared with the learner: shown while an invitation opens it, else "ended". */
export function SharedGate({ bankId, children }: SharedGateProps) {
  const { t } = useI18n();
  const { banks, loading } = useSharedBanks();
  const bank = banks.find((b) => b.id === bankId);
  if (loading) return <p className="x-hint">{t('common.loading')}</p>;
  if (!bank)
    return <EmptyState icon={Lock} title={t('xr.g3.accessEnded')} body={t('xr.g3.noShared')} />;
  return children(bank);
}
