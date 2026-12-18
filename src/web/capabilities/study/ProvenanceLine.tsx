import type { Provenance } from '../../../contracts/study.js';
import { MutedText } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';

/** Where the question comes from (M42): book, year, page and number; an exam sends it after submission. */
export function ProvenanceLine({ provenance }: { provenance: Provenance | null }) {
  const { t } = useI18n();
  if (!provenance) return null;
  const year = provenance.year ? ` (${provenance.year})` : '';
  return (
    <MutedText>
      <span dir="auto">{`${provenance.source}${year}`}</span> · {t('study.provenance.page')}{' '}
      {provenance.page} · {t('study.provenance.number')} {provenance.number}
    </MutedText>
  );
}
