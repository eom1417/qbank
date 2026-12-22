import { useNavigate, useParams } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Stat, Stats } from '../../../design-system/components/xr/core/Data.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { ArrowLeft, Download, Lock } from '../../../design-system/components/xr/core/icons.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { Problem } from '../../library/xr/Problem.js';
import { exportUrl } from '../api.js';
import { knownExclusions, useExportChoice, useExportPreview } from '../use-export-preview.js';

type Choice = ReturnType<typeof useExportChoice>;

/** Which chapters go into the file; none chosen means the whole bank (FR-18-003). */
function Chapters({ choice }: { choice: Choice }) {
  const { t } = useI18n();
  if (choice.chapters.length === 0) return null;
  return (
    <PageSection title={t('xr.export.chapters')}>
      <p className="x-hint">{t('xr.export.chapters.about')}</p>
      <fieldset className="x-form">
        <legend className="x-sr">{t('xr.export.chapters')}</legend>
        {choice.chapters.map((c) => (
          <Checkbox
            key={c.id}
            label={<bdi>{c.name}</bdi>}
            checked={choice.chapterIds.includes(c.id)}
            onChange={() => choice.toggle(c.id)}
          />
        ))}
      </fieldset>
    </PageSection>
  );
}

/** The server's own count of what the file holds, what it never holds, then the download. */
function Preview({ bankId, chapterIds }: { bankId: string; chapterIds: string[] }) {
  const { t } = useI18n();
  const state = useExportPreview(bankId, chapterIds);
  if (state.status === 'error') return <Problem error={state.error} />;
  if (state.status !== 'ready') return <div aria-busy="true" />;
  const p = state.data;
  const never = knownExclusions(p.notIncluded);
  const download = () => window.location.assign(exportUrl(bankId, chapterIds));
  return (
    <PageSection title={t('xr.export.holds')}>
      <Stats label={t('xr.export.holds')}>
        <Stat label={t('xr.export.questions')} value={p.questions} />
        <Stat label={t('xr.export.pictures')} value={p.pictures} />
        <Stat label={t('xr.export.notes')} value={p.notes} />
        <Stat label={t('xr.export.chaptersCount')} value={p.chapters} />
        <Stat label={t('xr.export.sources')} value={p.sources} />
      </Stats>
      <Callout icon={Lock}>
        <p>{t('export.notIncluded')}</p>
        <ul className="x-policy">
          {never.map((n) => (
            <li key={n}>{t(`export.not.${n}`)}</li>
          ))}
        </ul>
      </Callout>
      <div className="x-actions">
        <Button variant="primary" icon={Download} onClick={download}>
          {t('export.download')}
        </Button>
      </div>
    </PageSection>
  );
}

/** Exporting a bank as a file the owner keeps, all of it or some chapters (UI-26, FR-18-001). */
export function XrExport() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const bankId = useParams()['bankId'] ?? '';
  const choice = useExportChoice(bankId);
  const back = (
    <Button icon={ArrowLeft} onClick={() => void navigate(`/banks/${bankId}`)}>
      {t('xr.export.back')}
    </Button>
  );
  return (
    <>
      <PageHeader title={t('export.title')} description={t('xr.export.about')} actions={back} />
      <Chapters choice={choice} />
      <Preview key={choice.chapterIds.join()} bankId={bankId} chapterIds={choice.chapterIds} />
    </>
  );
}
