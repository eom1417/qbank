import type { ImportResponse } from '../../../contracts/sources.js';
import { Alert, Meter, MutedText, Row, Spinner } from '../../design-system/index.js';
import { useI18n, type MessageKey } from '../../platform/i18n/i18n.js';
import { importShare } from './import-progress.js';

/**
 * One import's bar (M51): a share with its count where one is measurable, else a turning ring
 * and the stage; a note while the server cannot be reached.
 */
export function ImportBar({ job, offline }: { job: ImportResponse; offline: boolean }) {
  const { t } = useI18n();
  const share = importShare(job);
  const stage = t(`import.stage.${job.stage}`);
  const what =
    share.of === 'pages'
      ? t('import.live.pages')
      : share.of && t(`import.step.${share.of}` as MessageKey);
  return (
    <>
      {share.percent === null ? (
        <Row>
          <Spinner label={stage} />
          <MutedText>{`${stage} · ${t('import.live.working')}`}</MutedText>
        </Row>
      ) : (
        <>
          <Meter percent={share.percent} label={t('import.live.title')} />
          <MutedText>
            {share.total > 0
              ? `${stage} · ${what}: ${share.done} / ${share.total} · ${share.percent}%`
              : stage}
          </MutedText>
        </>
      )}
      {offline && <Alert tone="info">{t('import.live.offline')}</Alert>}
    </>
  );
}
