import type { ImportResponse } from '../../../contracts/sources.js';
import { Alert, MutedText } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { said } from './said.js';
import { DocumentMapFacts } from './DocumentMapFacts.js';

/**
 * What a pipeline import learnt of its file (M34 P6): the tier it started with, the document
 * type and whether it has been measured (Q59) and pages of unknown shape.
 */
export function PipelineFacts({ job }: { job: ImportResponse }) {
  const { t } = useI18n();
  const facts = job.ai?.pipeline;
  if (!facts) return null;
  return (
    <>
      {job.ai?.tier && (
        <MutedText>
          {t('import.report.tier')}: {t(`import.tier.${job.ai.tier}`)}
        </MutedText>
      )}
      {facts.family && (
        <MutedText>
          {t('import.report.family')}: {said(t, 'import.family', facts.family)}
        </MutedText>
      )}
      {!facts.measured && <Alert tone="info">{t('import.report.unmeasured')}</Alert>}
      {facts.unknownPages.length > 0 && (
        <MutedText>
          {t('import.report.unknownPages')}: <bdi>{facts.unknownPages.join(', ')}</bdi>
        </MutedText>
      )}
      {/* Review by reason is the outcome's (M50), for every import, not only the pipeline's. */}
      {facts.map && <DocumentMapFacts map={facts.map} />}
    </>
  );
}
