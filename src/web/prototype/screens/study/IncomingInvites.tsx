import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { Mail, Users } from '../../../design-system/components/xr/core/icons.js';
import { Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { go } from '../../router.js';
import { change, useDb } from '../../sim/db.js';
import type { Incoming } from '../../sim/data-sharing.js';

export const setIncoming = (id: string, status: Incoming['status'] | null) =>
  change((d) => ({
    ...d,
    incoming:
      status === null
        ? d.incoming.filter((i) => i.id !== id)
        : d.incoming.map((i) => (i.id === id ? { ...i, status } : i)),
  }));

function Aside({ invite }: { invite: Incoming }) {
  const l = useL();
  if (invite.status === 'accepted') return <Badge tone="success">{l('Accepted', 'مقبولة')}</Badge>;
  if (invite.status === 'expired') return <Badge>{l('Expired', 'منتهية')}</Badge>;
  return (
    <Button size="compact" variant="primary" onClick={() => go(`#/invite?code=${invite.id}`)}>
      {l('Review invitation', 'راجع الدعوة')}
    </Button>
  );
}

/** Invitations other people sent this account (S-11 › Invitations). */
export function IncomingInvites() {
  const l = useL();
  const d = useDb();
  if (d.incoming.length === 0)
    return (
      <EmptyState
        icon={Mail}
        title={l('No invitations', 'لا دعوات')}
        body={l(
          'When someone shares a bank with you, it appears here.',
          'حين يشاركك أحد بنكًا يظهر هنا.',
        )}
      />
    );
  const bankName = (id: string) => d.banks.find((b) => b.id === id)?.name ?? id;
  const meta = (i: Incoming) =>
    i.status === 'expired'
      ? l(`Ask ${i.from} for a new invitation.`, `اطلب من ${i.from} دعوة جديدة.`)
      : l(`From ${i.from}`, `من ${i.from}`);
  return (
    <Rows label={l('Invitations', 'الدعوات')}>
      {d.incoming.map((i) => (
        <Row
          key={i.id}
          icon={Users}
          title={<bdi>{bankName(i.bankId)}</bdi>}
          meta={meta(i)}
          aside={<Aside invite={i} />}
        />
      ))}
    </Rows>
  );
}
