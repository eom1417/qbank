import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import type { ShareStatus, ShareView } from '../../../../contracts/sharing.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  Link2,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { changeShare, fetchShares, type ShareAction } from '../api.js';
import { allowedControls } from '../share-labels.js';
import { policyLines } from './link-policy.js';
import { LinkForm } from './LinkForm.js';

const STATUS_KEYS: Record<ShareStatus, MessageKey> = {
  active: 'xr.share.link.active',
  paused: 'xr.share.link.paused',
  scheduled: 'xr.share.link.scheduled',
  ended: 'xr.share.link.ended',
  archived: 'xr.share.link.archived',
};

type Act = (id: string, action: ShareAction) => void;

/** Pause, resume and end as its lifecycle allows; open shows its rules, record and results. */
function LinkActions({ link, act }: { link: ShareView; act: Act }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const open = () => void navigate(`/banks/${link.bankId}/channels?share=${link.id}`);
  const can = allowedControls(link.status);
  return (
    <span className="x-cell-actions">
      {can.pause && (
        <Button size="compact" onClick={() => act(link.id, 'pause')}>
          {t('xr.share.pause')}
        </Button>
      )}
      {can.resume && (
        <Button size="compact" onClick={() => act(link.id, 'resume')}>
          {t('xr.share.resume')}
        </Button>
      )}
      {can.end && (
        <Button size="compact" variant="quiet" onClick={() => act(link.id, 'end')}>
          {t('xr.share.end')}
        </Button>
      )}
      <Button size="compact" variant="quiet" onClick={open}>
        {t('xr.share.open')}
      </Button>
    </span>
  );
}

function useLinkColumns(act: Act): Column<ShareView>[] {
  const i18n = useI18n();
  const { t } = i18n;
  const now = new Date();
  return [
    { key: 'title', label: t('xr.share.col.link'), render: (x) => <bdi>{x.name}</bdi> },
    {
      key: 'policy',
      label: t('xr.share.col.policy'),
      secondary: true,
      render: (x) => policyLines(x.kind, x.policy, i18n, now).slice(0, 2).join(' '),
    },
    {
      key: 'status',
      label: t('xr.share.col.status'),
      render: (x) => <Badge>{t(STATUS_KEYS[x.status])}</Badge>,
    },
    { key: 'taken', label: t('xr.share.col.taken'), numeric: true, render: (x) => x.uses },
    {
      key: 'act',
      label: <span className="x-sr">{t('xr.share.actions')}</span>,
      render: (x) => <LinkActions link={x} act={act} />,
    },
  ];
}

/** The owner's exam and practice links (DEC-39), with their policy and lifecycle. */
export function Links() {
  const { t } = useI18n();
  const { state, reload } = useQuery(useCallback(() => fetchShares(), []));
  const [creating, setCreating] = useState(false);
  const change = useAction(async (id: string, action: ShareAction) => {
    await changeShare(id, action);
    reload();
  });
  const columns = useLinkColumns((id, action) => void change.run(id, action));
  const all = state.status === 'ready' ? state.data.shares : [];
  const rows = all.filter((share) => share.kind !== 'agent');
  const problem = state.status === 'error' ? state.error : change.error;
  return (
    <>
      <div className="x-actions">
        <Button variant="primary" icon={Link2} onClick={() => setCreating(true)}>
          {t('xr.share.link.new')}
        </Button>
      </div>
      <DataTable
        caption={t('xr.share.tab.links')}
        columns={columns}
        rows={rows}
        rowKey={(x) => x.id}
      />
      {problem && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t(problem)}
        </Callout>
      )}
      <LinkForm open={creating} onClose={() => setCreating(false)} onMade={reload} />
    </>
  );
}
