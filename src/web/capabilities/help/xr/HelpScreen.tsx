import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { SearchField } from '../../../design-system/components/xr/core/Fields.js';
import {
  Check,
  CircleHelp,
  Keyboard,
  Send,
} from '../../../design-system/components/xr/core/icons.js';
import { TextArea } from '../../../design-system/components/xr/core/Inputs.js';
import {
  PageHeader,
  PageSection,
  Row,
  Rows,
} from '../../../design-system/components/xr/shell/AppShell.js';
import { ShortcutsDialog } from '../../../design-system/components/xr/study/StudyDialogs.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { PageRegion } from '../../identity/PageRegion.js';
import { useSession } from '../../identity/session.js';
import { sendFeedback } from '../../operator/api.js';
import { feedbackSendError, feedbackUrl } from '../feedback-note.js';
import { ARTICLES, bodyKey, titleKey } from './help-articles.js';
import { SupportReport } from './SupportReport.js';

function Articles() {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const found = ARTICLES.filter(
    (x) => !q || `${t(titleKey(x))} ${t(bodyKey(x))}`.toLowerCase().includes(q),
  );
  return (
    <PageSection title={t('xr.help.articles')}>
      <SearchField
        label={t('xr.help.search')}
        placeholder={t('xr.help.search')}
        value={query}
        onChange={setQuery}
      />
      {found.length === 0 ? (
        <EmptyState
          icon={CircleHelp}
          title={t('xr.help.noMatch')}
          body={t('xr.help.noMatch.body')}
        />
      ) : (
        <Rows label={t('xr.help.articles')}>
          {found.map((x) => (
            <Row key={x.id} title={t(titleKey(x))} meta={t(bodyKey(x))} href={x.href} />
          ))}
        </Rows>
      )}
    </PageSection>
  );
}

/**
 * The note goes to the server's operator with the screen it came from (M31); a local install
 * has no operator, so it opens a GitHub issue the owner submits themselves (M28.2).
 */
function useSendNote(onSent: () => void) {
  const { mode } = useSession();
  return useAction(async (text: string) => {
    if (mode === 'accounts') await sendFeedback({ message: text.trim(), screen: '/help' });
    else window.open(feedbackUrl('problem', text, '', null), '_blank', 'noopener');
    onSent();
  });
}

function Feedback() {
  const { t } = useI18n();
  const { mode } = useSession();
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const send = useSendNote(() => (setSent(true), setText('')));
  const label = mode === 'accounts' ? t('xr.help.send') : t('feedback.open');
  const empty = !text.trim() || send.busy;
  const thanked = sent && mode === 'accounts';
  return (
    <PageSection title={t('xr.help.feedback')}>
      <div className="x-form">
        <TextArea
          label={t('xr.help.feedback.ask')}
          hint={t('xr.help.feedback.hint')}
          value={text}
          onChange={(next) => (setText(next), setSent(false))}
        />
        <div className="x-actions">
          <Button icon={Send} disabled={empty} onClick={() => void send.run(text)}>
            {label}
          </Button>
          {thanked && (
            <InlineStatus tone="quiet" icon={Check}>
              {t('xr.help.sent')}
            </InlineStatus>
          )}
          {send.error && (
            <InlineStatus tone="danger">{t(feedbackSendError(send.error))}</InlineStatus>
          )}
        </div>
      </div>
    </PageSection>
  );
}

/** Help (S-23): searchable articles, the keyboard shortcuts, a feedback form and a support report. */
export function XrHelpScreen() {
  const { t } = useI18n();
  const [keys, setKeys] = useState(false);
  const shortcuts = (
    <Button icon={Keyboard} onClick={() => setKeys(true)}>
      {t('xr.settings.shortcuts')}
    </Button>
  );
  return (
    <PageRegion>
      <PageHeader title={t('xr.help.title')} actions={shortcuts} />
      <Articles />
      <Feedback />
      <SupportReport />
      <ShortcutsDialog open={keys} onClose={() => setKeys(false)} />
    </PageRegion>
  );
}
