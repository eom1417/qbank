import { useState, type ReactNode } from 'react';
import type { FeedbackListResponse } from '../../../../contracts/operator.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Ban } from '../../../design-system/components/xr/core/icons.js';
import { ProgressUnknown } from '../../../design-system/components/xr/core/Feedback.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useSession } from '../../identity/session.js';
import { fetchFeedback } from '../api.js';
import { FeedbackPanel, ResetsPanel } from './OperatorInboxes.js';
import { QueuePanel, StatusPanel } from './OperatorService.js';

type Tab = 'resets' | 'feedback' | 'queue' | 'status';

interface Feedback {
  data: FeedbackListResponse;
  reload(): void;
}

const PANELS: Record<Tab, (feedback: Feedback) => ReactNode> = {
  resets: () => <ResetsPanel />,
  feedback: (feedback) => <FeedbackPanel {...feedback} />,
  queue: () => <QueuePanel />,
  status: () => <StatusPanel />,
};

/** The console's sections; a Google-only server has no password resets (DEC-42). */
function useTabs() {
  const { t } = useI18n();
  const { signInMethod } = useSession();
  const all: { id: Tab; label: string }[] = [
    { id: 'resets', label: t('xr.op.tab.resets') },
    { id: 'feedback', label: t('xr.op.tab.feedback') },
    { id: 'queue', label: t('xr.op.tab.queue') },
    { id: 'status', label: t('xr.op.tab.status') },
  ];
  return signInMethod === 'google' ? all.filter((tab) => tab.id !== 'resets') : all;
}

function Console({ feedback }: { feedback: Feedback }) {
  const { t } = useI18n();
  const tabs = useTabs();
  const [picked, setTab] = useState<Tab | null>(null);
  const tab = picked ?? tabs[0]?.id ?? 'feedback';
  return (
    <Tabs<Tab> label={t('xr.op.title')} tabs={tabs} current={tab} onChange={setTab}>
      {PANELS[tab](feedback)}
    </Tabs>
  );
}

/**
 * Operator console (S-24, DEC-40): reset requests, feedback, queue and status. The server
 * decides who may see it: the first answer (feedback) settles it, and no other section asks the
 * server before it says yes, so anyone else sees its refusal once, and nothing else.
 */
export function XrOperator() {
  const { t } = useI18n();
  const { state, reload } = useQuery(fetchFeedback);
  let body: ReactNode;
  if (state.status === 'loading') body = <ProgressUnknown label={t('common.loading')} />;
  else if (state.status === 'error') body = <EmptyState icon={Ban} title={t(state.error)} />;
  else body = <Console feedback={{ data: state.data, reload }} />;
  return (
    <>
      <PageHeader title={t('xr.op.title')} />
      {body}
    </>
  );
}
