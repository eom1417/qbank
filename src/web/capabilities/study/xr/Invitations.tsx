import { useCallback, useState } from 'react';
import type { InviteStatus, SentInvite } from '../../../../contracts/study-invites.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Mail, TriangleExclamationPoint } from '../../../design-system/components/xr/core/icons.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { decideInvite, fetchInvites } from '../api.js';
import { EMPTY_INVITE, InviteForm, type InviteDraft } from './InviteForm.js';

const STATUS_KEYS: Record<InviteStatus, MessageKey> = {
  pending: 'xr.share.invite.pending',
  active: 'xr.share.invite.active',
  declined: 'xr.share.invite.declined',
  expired: 'xr.share.invite.expired',
  revoked: 'xr.share.invite.revoked',
};

interface Handlers {
  onRevoke(invite: SentInvite): void;
  onAgain(invite: SentInvite): void;
}

function InviteAction({ invite, onRevoke, onAgain }: Handlers & { invite: SentInvite }) {
  const { t } = useI18n();
  if (invite.status === 'expired')
    return (
      <Button size="compact" onClick={() => onAgain(invite)}>
        {t('xr.share.sendAgain')}
      </Button>
    );
  if (invite.status === 'revoked' || invite.status === 'declined') return null;
  return (
    <Button size="compact" variant="quiet" onClick={() => onRevoke(invite)}>
      {t('xr.share.revoke.open')}
    </Button>
  );
}

const actionColumn = (label: string, handlers: Handlers): Column<SentInvite> => ({
  key: 'act',
  label: <span className="x-sr">{label}</span>,
  render: (i) => <InviteAction invite={i} {...handlers} />,
});

function useInviteColumns(handlers: Handlers): Column<SentInvite>[] {
  const { t } = useI18n();
  const banks = (i: SentInvite) => i.banks.map((b) => b.name).join(', ');
  const scope = (i: SentInvite) =>
    i.years.length ? i.years.join(', ') : t('xr.share.allEditions');
  return [
    { key: 'email', label: t('xr.share.col.person'), render: (i) => i.email },
    {
      key: 'banks',
      label: t('xr.share.col.banks'),
      secondary: true,
      render: (i) => <bdi>{banks(i)}</bdi>,
    },
    { key: 'scope', label: t('xr.share.col.editions'), secondary: true, render: scope },
    {
      key: 'status',
      label: t('xr.share.col.status'),
      render: (i) => <Badge>{t(STATUS_KEYS[i.status])}</Badge>,
    },
    actionColumn(t('xr.share.actions'), handlers),
  ];
}

interface RevokeProps {
  invite: SentInvite | null;
  onRevoke(id: string): void;
  onClose(): void;
}

/** Withdrawing access is immediate; the learner's own history stays theirs. */
function RevokeDialog({ invite, onRevoke, onClose }: RevokeProps) {
  const { t } = useI18n();
  return (
    <ConfirmDialog
      open={invite !== null}
      title={t('xr.share.revoke.title')}
      confirm={t('xr.share.revoke')}
      cancel={t('xr.share.revoke.keep')}
      tone="danger"
      onConfirm={() => invite && onRevoke(invite.id)}
      onClose={onClose}
    >
      <p>{t('xr.share.revoke.note')}</p>
    </ConfirmDialog>
  );
}

const againOf = (i: SentInvite): InviteDraft => ({
  email: i.email,
  banks: i.banks.map((b) => b.id),
  years: [...i.years],
});

/** The owner's invitations (M43): who, which banks and editions, where each stands. */
export function Invitations() {
  const { t } = useI18n();
  const { state, reload } = useQuery(useCallback(() => fetchInvites(), []));
  const [revoking, setRevoking] = useState<SentInvite | null>(null);
  const [inviting, setInviting] = useState<{ draft: InviteDraft; n: number } | null>(null);
  const revoke = useAction(async (id: string) => {
    await decideInvite(id, 'revoke');
    reload();
  });
  const open = (draft: InviteDraft) => setInviting((x) => ({ draft, n: (x?.n ?? 0) + 1 }));
  const columns = useInviteColumns({ onRevoke: setRevoking, onAgain: (i) => open(againOf(i)) });
  const rows = state.status === 'ready' ? state.data.sent : [];
  const problem = state.status === 'error' ? state.error : revoke.error;
  return (
    <>
      <div className="x-actions">
        <Button variant="primary" icon={Mail} onClick={() => open(EMPTY_INVITE)}>
          {t('xr.share.invite.open')}
        </Button>
      </div>
      {problem && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t(problem)}
        </Callout>
      )}
      <DataTable
        caption={t('xr.share.tab.invitations')}
        columns={columns}
        rows={rows}
        rowKey={(i) => i.id}
      />
      <RevokeDialog
        invite={revoking}
        onRevoke={(id) => void revoke.run(id)}
        onClose={() => setRevoking(null)}
      />
      <InviteForm
        key={inviting?.n ?? 0}
        open={inviting !== null}
        initial={inviting?.draft ?? EMPTY_INVITE}
        onClose={() => setInviting(null)}
        onSent={reload}
      />
    </>
  );
}
