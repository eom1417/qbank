import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import {
  Ban,
  Hourglass,
  ShieldCheck,
  Users,
} from '../../../design-system/components/xr/core/icons.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb } from '../../sim/db.js';
import { setIncoming } from '../study/IncomingInvites.js';

function Gone({ expired, from }: { expired: boolean; from: string }) {
  const l = useL();
  return (
    <EmptyState
      icon={expired ? Hourglass : Ban}
      title={
        expired
          ? l('This invitation has expired', 'انتهت صلاحية هذه الدعوة')
          : l('This invitation is not valid', 'هذه الدعوة غير صالحة')
      }
      body={
        expired
          ? l(`Ask ${from} to send a new one.`, `اطلب من ${from} إرسال دعوة جديدة.`)
          : l(
              'It may have been used already or withdrawn. Ask the sender for a new one.',
              'ربما استُخدمت أو سُحبت. اطلب من المرسل دعوة جديدة.',
            )
      }
      action={<Button onClick={() => go('#/')}>{l('Go home', 'إلى الرئيسية')}</Button>}
    />
  );
}

/** What the invitee can do and what stays private (DEC-53). */
function InviteeTerms() {
  const l = useL();
  return (
    <Callout icon={ShieldCheck}>
      <ul className="proto-policy">
        <li>
          {l(
            'You can study this bank; you cannot change its questions.',
            'يمكنك دراسة هذا البنك دون تعديل أسئلته.',
          )}
        </li>
        <li>
          {l(
            'Your flags, favourites, notes and results stay private to you.',
            'علاماتك ومفضلتك وملاحظاتك ونتائجك خاصة بك.',
          )}
        </li>
        <li>
          {l(
            'You can report a problem with a question; the owner sees the report, not who you are studying with.',
            'يمكنك الإبلاغ عن مشكلة في سؤال؛ يرى المالك البلاغ فقط.',
          )}
        </li>
        <li>
          {l('The owner can end your access at any time.', 'يمكن للمالك إنهاء وصولك في أي وقت.')}
        </li>
      </ul>
    </Callout>
  );
}

function Accepted({ name, onOpen }: { name: string; onOpen(): void }) {
  const l = useL();
  return (
    <EmptyState
      icon={Users}
      title={l('Already accepted', 'مقبولة مسبقًا')}
      body={<bdi>{name}</bdi>}
      action={
        <Button variant="primary" onClick={onOpen}>
          {l('Open the bank', 'افتح البنك')}
        </Button>
      }
    />
  );
}

/** Accepting an invitation (S-26): who, what, and what the owner can and cannot see. */
export function InviteScreen({ params }: { params: URLSearchParams }) {
  const l = useL();
  const d = useDb();
  const invite = d.incoming.find((i) => i.id === params.get('code'));
  if (!invite || invite.status === 'expired')
    return <Gone expired={invite?.status === 'expired'} from={invite?.from ?? ''} />;
  const bank = d.banks.find((b) => b.id === invite.bankId);
  const open = () => go(`#/library/bank?id=${invite.bankId}`);
  if (invite.status === 'accepted') return <Accepted name={bank?.name ?? ''} onOpen={open} />;
  const accept = () => {
    setIncoming(invite.id, 'accepted');
    open();
  };
  const decline = () => {
    setIncoming(invite.id, null);
    go('#/');
  };
  return (
    <>
      <PageHeader
        title={l(`${invite.from} invited you`, `دعاك ${invite.from}`)}
        description={bank?.name}
      />
      <InviteeTerms />
      <div className="proto-actions">
        <Button variant="primary" onClick={accept}>
          {l('Accept', 'اقبل')}
        </Button>
        <Button onClick={decline}>{l('Decline', 'ارفض')}</Button>
      </div>
    </>
  );
}
