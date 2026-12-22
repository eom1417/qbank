import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  ClipboardCheck,
  Info,
  Play,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { ConfigureStep } from './ConfigureStep.js';
import { FilesStep } from './ImportFiles.js';
import { ImportQueue } from './ImportQueue.js';
import { useHeld } from './use-held.js';
import { useImportList } from './use-import-list.js';
import { useImportDraft, type ImportDraft } from './use-import-draft.js';

function StartBar({ draft }: { draft: ImportDraft }) {
  const { t } = useI18n();
  return (
    <div className="x-actions">
      <Button
        variant="primary"
        icon={Play}
        disabled={!draft.canStart}
        onClick={() => void draft.start.run()}
      >
        {fill(t('xr.imp.start'), { n: draft.ready.length })}
      </Button>
      {!draft.config.rights && <span className="x-hint">{t('xr.imp.start.rights')}</span>}
    </div>
  );
}

function QualityLink() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const held = useHeld().held;
  const label =
    held === null ? t('xr.imp.quality') : fill(t('xr.imp.quality.n'), { n: held.length });
  return (
    <Button icon={ClipboardCheck} onClick={() => void navigate('/imports/quality')}>
      {label}
    </Button>
  );
}

/** Import center (S-15): files → configure → start, on one page; the queue below. */
export function ImportCenter() {
  const { t } = useI18n();
  const list = useImportList();
  const draft = useImportDraft(list.reload);
  const chosen = draft.files.length > 0;
  return (
    <>
      <PageHeader
        title={t('xr.imp.title')}
        description={t('xr.imp.about')}
        actions={<QualityLink />}
      />
      <PageSection title={t('xr.imp.files')}>
        <FilesStep draft={draft} />
      </PageSection>
      {chosen && <ConfigureStep draft={draft} />}
      {chosen && <StartBar draft={draft} />}
      {draft.start.error && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t(draft.start.error)}
        </Callout>
      )}
      {draft.started > 0 && (
        <Callout icon={Info}>{fill(t('xr.imp.started'), { n: draft.started })}</Callout>
      )}
      <PageSection title={t('xr.imp.queue')}>
        <ImportQueue list={list} />
      </PageSection>
    </>
  );
}
