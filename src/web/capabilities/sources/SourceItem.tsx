import { Link } from 'react-router';
import type { SourceListResponse } from '../../../contracts/sources.js';
import { Badge, MutedText, Row } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { FINISHED_STAGES } from './api.js';
import { EditionYearField } from './EditionYearField.js';
import { LiveImport } from './LiveImport.js';
import { OriginalFile } from './OriginalFile.js';
import { RecheckPanel } from './RecheckPanel.js';
import { RereadPanel } from './RereadPanel.js';

interface SourceItemProps {
  source: SourceListResponse['sources'][number];
  onChange(): void;
}

/** One source: its latest import, real counts, its original, and reading or checking it again. */
export function SourceItem({ source, onChange }: SourceItemProps) {
  const { t } = useI18n();
  const finished = FINISHED_STAGES.has(source.latestImport.stage);
  const questions = source.sourceType !== 'answer_key';
  return (
    <li className="qb-list__item">
      <Row>
        <Link className="qb-grow" to={`/imports/${source.latestImport.id}`}>
          <bdi>{source.fileName}</bdi>
        </Link>
        <Badge>{t(`import.stage.${source.latestImport.stage}`)}</Badge>
      </Row>
      <MutedText>
        {t('source.pages')}: {source.pageFrom}–{source.pageTo} · {t('source.questions')}:{' '}
        {source.questions.total} · {t('source.review')}: {source.questions.needsReview} ·{' '}
        {t('source.eligible')}: {source.questions.eligible}
      </MutedText>
      {!finished && <LiveImport importId={source.latestImport.id} onEnd={onChange} />}
      {questions && (
        <EditionYearField sourceId={source.id} year={source.editionYear} onChange={onChange} />
      )}
      <OriginalFile source={source} finished={finished} onChange={onChange} />
      {finished && questions && (
        <RereadPanel sourceId={source.id} hasOriginal={source.hasOriginal} />
      )}
      {finished && source.questions.total > 0 && <RecheckPanel sourceId={source.id} />}
    </li>
  );
}
