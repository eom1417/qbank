import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Check, ClipboardCheck, Copy } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useModeCopy } from '../../identity/mode-copy.js';
import { useSupportReport } from '../use-support-report.js';

/**
 * A support report the owner builds, reads, then copies themselves (FR-22-007): counts and
 * versions only, no questions, files or notes, and nothing is sent from here.
 */
export function SupportReport() {
  const { t } = useI18n();
  const copy = useModeCopy();
  const { text, copied, build, copy: copyReport } = useSupportReport();
  return (
    <PageSection title={t('support.title')}>
      <p className="x-hint">{copy('support.lead')}</p>
      <div className="x-actions">
        <Button icon={ClipboardCheck} disabled={build.busy} onClick={() => void build.run()}>
          {t('support.build')}
        </Button>
        {text && (
          <Button icon={Copy} onClick={copyReport}>
            {t('support.copy')}
          </Button>
        )}
        {copied && (
          <InlineStatus tone="quiet" icon={Check}>
            {t('support.copied')}
          </InlineStatus>
        )}
        {build.error && <InlineStatus tone="danger">{t(build.error)}</InlineStatus>}
      </div>
      {text && (
        <pre className="x-code" dir="ltr">
          {text}
        </pre>
      )}
    </PageSection>
  );
}
