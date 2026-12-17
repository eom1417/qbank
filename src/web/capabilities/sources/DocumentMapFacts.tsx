import type { MapSummary } from '../../../contracts/document-map.js';
import { MutedText } from '../../design-system/index.js';
import { useI18n, type MessageKey } from '../../platform/i18n/i18n.js';

/**
 * What the import's map of its file says (B, DEC-49): how it was made, its pages by kind, the
 * chapters whose numbering starts again and the pages it could not place, read in full anyway.
 */
export function DocumentMapFacts({ map }: { map: MapSummary }) {
  const { t } = useI18n();
  const kinds = map.kinds
    .map(({ kind, pages }) => `${t(`import.map.kind.${kind}` as MessageKey)} ${pages}`)
    .join('، ');
  return (
    <>
      <MutedText>
        {t('import.map.title')} ({t(`import.map.strategy.${map.strategy}` as MessageKey)}):{' '}
        <bdi>{kinds}</bdi>
      </MutedText>
      {map.sampled > 0 && (
        <MutedText>
          {t('import.map.sampled')}: {map.sampled}
        </MutedText>
      )}
      {map.restarts > 0 && (
        <MutedText>
          {t('import.map.restarts')}: {map.restarts}
        </MutedText>
      )}
      {map.unmapped.length > 0 && (
        <MutedText>
          {t('import.map.unmapped')}:{' '}
          <bdi>{map.unmapped.map((entry) => entry.page).join(', ')}</bdi>
        </MutedText>
      )}
    </>
  );
}
