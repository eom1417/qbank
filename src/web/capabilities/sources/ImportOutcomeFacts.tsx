import type { ImportOutcome } from '../../../contracts/sources.js';
import { Alert, MutedText } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { said } from './PipelineFacts.js';

/**
 * What the file holds now (M50), counted from its saved questions: whether the book itself was
 * read, how many questions are ready or wait (and why), and how many carry the book's own
 * answer, explanation and pictures. An AI step finishing is never shown as these.
 */
export function ImportOutcomeFacts({ outcome }: { outcome: ImportOutcome | null }) {
  const { t } = useI18n();
  if (!outcome) return null;
  return (
    <>
      <Alert tone="info">
        {t(`import.outcome.${outcome.operation}`)}
        {outcome.retried && ` ${t('import.outcome.retried')}`}
      </Alert>
      <MutedText>
        {t('import.outcome.questions')}: {outcome.questions} · {t('import.outcome.ready')}:{' '}
        {outcome.ready} · {t('import.outcome.held')}: {outcome.held}
      </MutedText>
      <MutedText>
        {t('import.outcome.sourceAnswer')}: {outcome.withSourceAnswer} ·{' '}
        {t('import.outcome.explanation')}: {outcome.withExplanation} ·{' '}
        {t('import.outcome.pictures')}: {outcome.withPictures}
      </MutedText>
      {outcome.aiChanged > 0 && (
        <MutedText>
          {t('import.outcome.aiChanged')}: {outcome.aiChanged}
        </MutedText>
      )}
      {outcome.setAside > 0 && (
        <MutedText>
          {t('import.outcome.setAside')}: {outcome.setAside}
        </MutedText>
      )}
      {outcome.notFoundAgain > 0 && (
        <MutedText>
          {t('import.outcome.notFoundAgain')}: {outcome.notFoundAgain}
        </MutedText>
      )}
      {outcome.heldReasons.length > 0 && (
        <ul className="qb-list" aria-label={t('import.outcome.reasons')}>
          {outcome.heldReasons.map((row) => (
            <li key={row.reason} className="qb-list__item">
              {said(t, 'review.reason', row.reason)}: {row.count}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
