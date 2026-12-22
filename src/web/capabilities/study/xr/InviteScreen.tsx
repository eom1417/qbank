import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import type { ReceivedInvite } from '../../../../contracts/study-invites.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  Ban,
  Hourglass,
  ShieldCheck,
  Users,
} from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { acceptInvite, decideInvite, fetchInvites } from '../api.js';
import { bankNames } from './IncomingInvites.js';
import { Problem } from '../../library/xr/Problem.js';
import { Missing, Waiting } from './ScreenState.js';

/** Where an accepted invitation leads: the first bank it opens (read only, DEC-51). */
const bankPath = (invite: ReceivedInvite) =>
  invite.banks[0] ? `/library/shared/${invite.banks[0].id}` : '/library';

function Gone({ invite }: { invite: ReceivedInvite | undefined }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const expired = invite?.status === 'expired';
  return (
    <EmptyState
      icon={expired ? Hourglass : Ban}
      title={t(expired ? 'xr.invite.expired' : 'xr.invite.invalid')}
      body={
        expired
          ? fill(t('xr.invite.expired.about'), { name: invite?.ownerName ?? '' })
          : t('xr.invite.invalid.about')
      }
      action={<Button onClick={() => void navigate('/')}>{t('xr.invite.home')}</Button>}
    />
  );
}

/** What the invitee can do and what stays private (DEC-51). */
function InviteeTerms() {
  const { t } = useI18n();
  return (
    <Callout icon={ShieldCheck}>
      <ul className="x-policy">
        <li>{t('xr.invite.terms.study')}</li>
        <li>{t('xr.invite.terms.private')}</li>
        <li>{t('xr.invite.terms.report')}</li>
        <li>{t('xr.invite.terms.end')}</li>
      </ul>
    </Callout>
  );
}

/** Accept with the owner's one-time code (M49: the e-mail alone proves nothing), or decline. */
function Pending({ invite }: { invite: ReceivedInvite }) {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [code, setCode] = useState(params.get('code') ?? '');
  const accept = useAction(async () => {
    await acceptInvite(invite.id, code.trim());
    void navigate(bankPath(invite));
  });
  const decline = useAction(async () => {
    await decideInvite(invite.id, 'decline');
    void navigate('/');
  });
  const busy = accept.busy || decline.busy;
  return (
    <>
      <PageHeader
        title={fill(t('xr.invite.title'), { name: invite.ownerName })}
        description={bankNames(invite, locale)}
      />
      <InviteeTerms />
      <TextField
        label={t('invites.code')}
        hint={t('invites.code.hint')}
        value={code}
        error={accept.error ? t('invites.code.wrong') : undefined}
        onChange={setCode}
      />
      <div className="x-actions">
        <Button
          variant="primary"
          disabled={busy || code.trim() === ''}
          onClick={() => void accept.run()}
        >
          {t('xr.invite.accept')}
        </Button>
        <Button disabled={busy} onClick={() => void decline.run()}>
          {t('xr.invite.decline')}
        </Button>
      </div>
      <Problem error={decline.error} />
    </>
  );
}

function Accepted({ invite }: { invite: ReceivedInvite }) {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  return (
    <EmptyState
      icon={Users}
      title={t('xr.invite.accepted')}
      body={<bdi>{bankNames(invite, locale)}</bdi>}
      action={
        <Button variant="primary" onClick={() => void navigate(bankPath(invite))}>
          {t('xr.invite.openBank')}
        </Button>
      }
    />
  );
}

/** Accepting an invitation (S-26): who, what, and what the owner can and cannot see. */
export function InviteScreen() {
  const id = useParams()['id'] ?? '';
  const { state } = useQuery(fetchInvites);
  if (state.status === 'loading') return <Waiting />;
  if (state.status === 'error') return <Missing error={state.error} />;
  const invite = state.data.received.find((i) => i.id === id);
  if (invite?.status === 'active') return <Accepted invite={invite} />;
  if (invite?.status !== 'pending') return <Gone invite={invite} />;
  return <Pending invite={invite} />;
}
