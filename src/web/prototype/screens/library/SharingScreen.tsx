import { useState, type ReactNode } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { Link2, Mail } from '../../../design-system/components/xr/core/icons.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb, type Db } from '../../sim/db.js';
import type { Invitation, ShareLink } from '../../sim/data-sharing.js';
import { policyLines, setInviteStatus, setLinkStatus } from '../../sim/sharing-actions.js';
import { RoundsList } from '../study/RoundsList.js';
import { InviteForm } from './InviteForm.js';
import { LinkForm } from './LinkForm.js';

type Tab = 'invitations' | 'links' | 'rounds';

function inviteColumns(d: Db, l: L, onRevoke: (i: Invitation) => void): Column<Invitation>[] {
  const banks = (i: Invitation) =>
    i.bankIds.map((id) => d.banks.find((b) => b.id === id)?.name ?? id).join(', ');
  const scope = (i: Invitation) =>
    i.years.length ? i.years.join(', ') : l('All editions', 'كل الإصدارات');
  const words: Record<Invitation['status'], string> = {
    pending: l('Pending', 'بانتظار القبول'),
    accepted: l('Accepted', 'مقبولة'),
    expired: l('Expired', 'منتهية'),
    revoked: l('Revoked', 'ملغاة'),
  };
  const action = (i: Invitation) => {
    if (i.status === 'expired')
      return (
        <Button size="compact" onClick={() => setInviteStatus(i.id, 'pending')}>
          {l('Send again', 'أعد الإرسال')}
        </Button>
      );
    if (i.status === 'revoked') return null;
    return (
      <Button size="compact" variant="quiet" onClick={() => onRevoke(i)}>
        {l('Revoke…', 'ألغِ…')}
      </Button>
    );
  };
  return [
    { key: 'email', label: l('Person', 'الشخص'), render: (i) => i.email },
    {
      key: 'banks',
      label: l('Banks', 'البنوك'),
      secondary: true,
      render: (i) => <bdi>{banks(i)}</bdi>,
    },
    { key: 'scope', label: l('Editions', 'الإصدارات'), secondary: true, render: scope },
    {
      key: 'status',
      label: l('Status', 'الحالة'),
      render: (i) => <Badge>{words[i.status]}</Badge>,
    },
    { key: 'act', label: <span className="x-sr">{l('Actions', 'إجراءات')}</span>, render: action },
  ];
}

function linkColumns(l: L): Column<ShareLink>[] {
  const words: Record<ShareLink['status'], string> = {
    active: l('Active', 'نشط'),
    paused: l('Paused', 'متوقف مؤقتًا'),
    scheduled: l('Scheduled', 'مجدول'),
    ended: l('Ended', 'منتهٍ'),
  };
  const action = (x: ShareLink) => (
    <span className="proto-cell-actions">
      {x.status === 'active' && (
        <Button size="compact" onClick={() => setLinkStatus(x.id, 'paused')}>
          {l('Pause', 'أوقف')}
        </Button>
      )}
      {x.status === 'paused' && (
        <Button size="compact" onClick={() => setLinkStatus(x.id, 'active')}>
          {l('Resume', 'استأنف')}
        </Button>
      )}
      {x.status !== 'ended' && (
        <Button size="compact" variant="quiet" onClick={() => setLinkStatus(x.id, 'ended')}>
          {l('End', 'أنهِ')}
        </Button>
      )}
      <Button size="compact" variant="quiet" onClick={() => go(`#/t?token=${x.id}`)}>
        {l('Open', 'افتح')}
      </Button>
    </span>
  );
  return [
    { key: 'title', label: l('Link', 'الرابط'), render: (x) => <bdi>{x.title}</bdi> },
    {
      key: 'policy',
      label: l('Policy', 'السياسة'),
      secondary: true,
      render: (x) => policyLines(x, l).slice(0, 2).join(' '),
    },
    {
      key: 'status',
      label: l('Status', 'الحالة'),
      render: (x) => <Badge>{words[x.status]}</Badge>,
    },
    { key: 'taken', label: l('Taken', 'المحاولات'), numeric: true, render: (x) => x.taken },
    { key: 'act', label: <span className="x-sr">{l('Actions', 'إجراءات')}</span>, render: action },
  ];
}

function Invitations() {
  const l = useL();
  const d = useDb();
  const [revoking, setRevoking] = useState<Invitation | null>(null);
  const [inviting, setInviting] = useState(false);
  return (
    <>
      <div className="proto-actions">
        <Button variant="primary" icon={Mail} onClick={() => setInviting(true)}>
          {l('Invite someone', 'ادعُ شخصًا')}
        </Button>
      </div>
      <DataTable
        caption={l('Invitations', 'الدعوات')}
        columns={inviteColumns(d, l, setRevoking)}
        rows={d.invites}
        rowKey={(i) => i.id}
      />
      <ConfirmDialog
        open={revoking !== null}
        title={l('Revoke access?', 'إلغاء الوصول؟')}
        confirm={l('Revoke', 'ألغِ')}
        cancel={l('Keep access', 'أبقِ الوصول')}
        tone="danger"
        onConfirm={() => revoking && setInviteStatus(revoking.id, 'revoked')}
        onClose={() => setRevoking(null)}
      >
        <p>
          {l(
            'Their history stays theirs; they lose access now.',
            'يبقى سجلهم لهم؛ ويفقدون الوصول الآن.',
          )}
        </p>
      </ConfirmDialog>
      <InviteForm open={inviting} onClose={() => setInviting(false)} />
    </>
  );
}

function Links() {
  const l = useL();
  const d = useDb();
  const [creating, setCreating] = useState(false);
  return (
    <>
      <div className="proto-actions">
        <Button variant="primary" icon={Link2} onClick={() => setCreating(true)}>
          {l('New link', 'رابط جديد')}
        </Button>
      </div>
      <DataTable
        caption={l('Links', 'الروابط')}
        columns={linkColumns(l)}
        rows={d.links}
        rowKey={(x) => x.id}
      />
      <LinkForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

/** Sharing (S-20): invitations to banks, governed links and rounds. Owner only. */
export function SharingScreen({ params }: { params: URLSearchParams }) {
  const l = useL();
  const tab = (params.get('tab') ?? 'invitations') as Tab;
  const tabs = [
    { id: 'invitations' as const, label: l('Invitations', 'الدعوات') },
    { id: 'links' as const, label: l('Links', 'الروابط') },
    { id: 'rounds' as const, label: l('Rounds', 'الجولات') },
  ];
  const panels: Record<Tab, ReactNode> = {
    invitations: <Invitations />,
    links: <Links />,
    rounds: <RoundsList />,
  };
  return (
    <>
      <PageHeader
        title={l('Sharing', 'المشاركة')}
        description={l(
          'Invited learners study with private marks. Links let anyone take a set without an account.',
          'يدرس المدعوون بعلامات خاصة. الروابط تتيح لأي شخص حل مجموعة دون حساب.',
        )}
      />
      <Tabs
        label={l('Sharing', 'المشاركة')}
        tabs={tabs}
        current={tab}
        onChange={(next) => go(`#/library/sharing?tab=${next}`)}
      >
        {panels[tab] ?? panels.invitations}
      </Tabs>
    </>
  );
}
