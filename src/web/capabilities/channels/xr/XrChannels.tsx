import { useCallback, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import type { ShareSecretResponse, ShareView } from '../../../../contracts/sharing.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  ArrowLeft,
  KeyRound,
  Link2,
  Share2,
} from '../../../design-system/components/xr/core/icons.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchBank } from '../../library/api.js';
import { Problem } from '../../library/xr/Problem.js';
import { fetchShares } from '../api.js';
import { usesLabel } from '../share-labels.js';
import { AgentForm } from './AgentForm.js';
import { LinkForm } from './LinkForm.js';
import { SecretDialog } from './SecretDialog.js';
import { ShareDrawer } from './ShareDrawer.js';

type Panel = 'link' | 'agent' | null;

function useShareColumns(onOpen: (share: ShareView) => void): Column<ShareView>[] {
  const { t } = useI18n();
  const { moment } = useDates();
  const used = (x: ShareView) => (x.lastUsedAt ? moment(x.lastUsedAt) : t('sharing.neverUsed'));
  return [
    { key: 'name', label: t('sharing.form.name'), render: (x) => <bdi>{x.name}</bdi> },
    { key: 'kind', label: t('xr.channels.kind'), render: (x) => t(`sharing.kind.${x.kind}`) },
    {
      key: 'status',
      label: t('xr.share.col.status'),
      render: (x) => <Badge>{t(`sharing.status.${x.status}`)}</Badge>,
    },
    {
      key: 'ready',
      label: t('sharing.ready'),
      numeric: true,
      secondary: true,
      render: (x) => x.ready,
    },
    {
      key: 'uses',
      label: t('xr.channels.uses'),
      numeric: true,
      render: (x) => <span title={t(usesLabel(x.kind))}>{x.uses}</span>,
    },
    { key: 'used', label: t('sharing.lastUsed'), secondary: true, render: used },
    {
      key: 'open',
      label: <span className="x-sr">{t('xr.share.actions')}</span>,
      render: (x) => (
        <Button size="compact" onClick={() => onOpen(x)}>
          {t('sharing.details.show')}
        </Button>
      ),
    },
  ];
}

/** The bank's name for the title; the page works without it. */
function useBankName(bankId: string) {
  const { state } = useQuery(useCallback(() => fetchBank(bankId), [bankId]));
  return state.status === 'ready' ? state.data.name : '';
}

function SharesTable(props: { shares: readonly ShareView[]; onOpen(share: ShareView): void }) {
  const { t } = useI18n();
  const columns = useShareColumns(props.onOpen);
  if (props.shares.length === 0)
    return <EmptyState icon={Share2} title={t('sharing.title')} body={t('sharing.empty')} />;
  return (
    <DataTable
      caption={t('sharing.title')}
      columns={columns}
      rows={props.shares}
      rowKey={(x) => x.id}
    />
  );
}

function HeaderActions({ bankId, onPanel }: { bankId: string; onPanel(p: Panel): void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <>
      <Button icon={ArrowLeft} onClick={() => void navigate(`/banks/${bankId}`)}>
        {t('xr.channels.back')}
      </Button>
      <Button icon={Link2} onClick={() => onPanel('link')}>
        {t('xr.share.link.new')}
      </Button>
      <Button variant="primary" icon={KeyRound} onClick={() => onPanel('agent')}>
        {t('xr.channels.agent.new')}
      </Button>
    </>
  );
}

/**
 * A bank's sharing (M30, DEC-39): every share of it, links for people and keys for programs,
 * each opened for its controls, rules, record and results. The server checks every request.
 */
export function XrChannels() {
  const { t } = useI18n();
  const bankId = useParams()['bankId'] ?? '';
  const name = useBankName(bankId);
  const { state, reload } = useQuery(useCallback(() => fetchShares(bankId), [bankId]));
  const [panel, setPanel] = useState<Panel>(null);
  const asked = useSearchParams()[0].get('share');
  const [openId, setOpenId] = useState<string | null>(asked);
  const [secret, setSecret] = useState<ShareSecretResponse | null>(null);
  const shares = state.status === 'ready' ? state.data.shares : [];
  const open = shares.find((s) => s.id === openId) ?? null;
  const shown = (created: ShareSecretResponse) => {
    setPanel(null);
    setSecret(created);
    reload();
  };
  const title = name ? `${t('sharing.title')} · ${name}` : t('sharing.title');
  return (
    <>
      <PageHeader
        title={title}
        description={t('sharing.lead')}
        actions={<HeaderActions bankId={bankId} onPanel={setPanel} />}
      />
      {state.status === 'loading' && <div aria-busy="true" />}
      {state.status === 'error' && <Problem error={state.error} />}
      {state.status === 'ready' && <SharesTable shares={shares} onOpen={(s) => setOpenId(s.id)} />}
      <LinkForm
        bankId={bankId}
        open={panel === 'link'}
        onClose={() => setPanel(null)}
        onMade={reload}
      />
      <AgentForm
        bankId={bankId}
        open={panel === 'agent'}
        onClose={() => setPanel(null)}
        onCreated={shown}
      />
      <ShareDrawer
        share={open}
        onClose={() => setOpenId(null)}
        onChanged={reload}
        onSecret={shown}
      />
      <SecretDialog created={secret} onClose={() => setSecret(null)} />
    </>
  );
}
