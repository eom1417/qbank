import { OutboxResponse } from '../../../contracts/dev.js';
import { Callout } from '../../design-system/components/xr/core/Feedback.js';
import { Info } from '../../design-system/components/xr/core/icons.js';
import { PageHeader, PageSection } from '../../design-system/components/xr/shell/AppShell.js';
import { apiRequest } from '../../platform/api/client.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useDates } from '../../platform/i18n/dates.js';

const fetchOutbox = () => apiRequest('GET', '/api/dev/outbox', OutboxResponse);

/** Local mail outbox (DEC-28): read the e-mails the app would have sent. Development only. */
export function OutboxScreen() {
  const { t } = useI18n();
  const when = useDates().moment;
  const { state } = useQuery(fetchOutbox);
  const messages = state.status === 'ready' ? state.data.messages : [];
  return (
    <main className="x-landing">
      <PageHeader title={t('dev.outbox.title')} description={t('dev.outbox.intro')} />
      {state.status === 'error' && <Callout icon={Info}>{t('dev.outbox.disabled')}</Callout>}
      {state.status === 'ready' && messages.length === 0 && (
        <p className="x-hint">{t('dev.outbox.empty')}</p>
      )}
      {messages.map((message) => (
        <PageSection key={message.id} title={message.subject}>
          <p className="x-hint">
            {message.to} · {when(message.createdAt)}
          </p>
          <pre className="x-code" dir="auto">
            {message.text}
          </pre>
        </PageSection>
      ))}
    </main>
  );
}
