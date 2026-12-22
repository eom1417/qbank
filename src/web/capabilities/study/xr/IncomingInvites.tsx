import { useNavigate } from 'react-router';
import type { ReceivedInvite } from '../../../../contracts/study-invites.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { Mail, Users } from '../../../design-system/components/xr/core/icons.js';
import { Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

/** The banks an invitation opens, as one list in the reader's language. */
export const bankNames = (invite: ReceivedInvite, locale: string) =>
  new Intl.ListFormat(locale).format(invite.banks.map((b) => b.name));

function Aside({ invite }: { invite: ReceivedInvite }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  if (invite.status === 'active') return <Badge tone="success">{t('xr.invites.accepted')}</Badge>;
  if (invite.status === 'expired') return <Badge>{t('xr.invites.expired')}</Badge>;
  if (invite.status !== 'pending') return <Badge>{t(`invites.status.${invite.status}`)}</Badge>;
  return (
    <Button
      size="compact"
      variant="primary"
      onClick={() => void navigate(`/study/invites/${invite.id}`)}
    >
      {t('xr.invites.review')}
    </Button>
  );
}

/** Invitations other people sent this account (S-11 › Invitations). */
export function IncomingInvites({ invites }: { invites: readonly ReceivedInvite[] }) {
  const { t, locale } = useI18n();
  if (invites.length === 0)
    return (
      <EmptyState icon={Mail} title={t('xr.invites.none')} body={t('xr.invites.none.about')} />
    );
  const meta = (i: ReceivedInvite) =>
    fill(t(i.status === 'expired' ? 'xr.invites.askNew' : 'xr.invites.from'), {
      name: i.ownerName,
    });
  return (
    <Rows label={t('xr.invites.label')}>
      {invites.map((i) => (
        <Row
          key={i.id}
          icon={Users}
          title={<bdi>{bankNames(i, locale)}</bdi>}
          meta={meta(i)}
          aside={<Aside invite={i} />}
        />
      ))}
    </Rows>
  );
}
