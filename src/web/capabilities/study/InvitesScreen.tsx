import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import type { InviteListResponse } from '../../../contracts/study-invites.js';
import {
  Alert,
  Badge,
  Button,
  Card,
  CodeText,
  ConfirmButton,
  Heading,
  MutedText,
  NarrowColumn,
  Row,
  Stack,
  Subtitle,
  TextField,
} from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { fill } from '../../platform/i18n/fill.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { acceptInvite, decideInvite, fetchInvites, sendInvite } from './api.js';
import { OwnBankChecks } from './BankChecks.js';

type Lists = InviteListResponse;

/** One invitation: whose or to whom, which banks, until when, and what may be done now. */
function InviteRow(props: {
  who: string;
  banks: readonly { name: string }[];
  status: Lists['sent'][number]['status'];
  expiresAt: string;
  actions?: ReactNode;
}) {
  const { t, locale } = useI18n();
  const until = new Date(props.expiresAt).toLocaleDateString(locale);
  return (
    <Stack>
      <Row>
        <bdi>{props.who}</bdi>
        <Badge>{t(`invites.status.${props.status}`)}</Badge>
      </Row>
      <MutedText>
        <bdi>{new Intl.ListFormat(locale).format(props.banks.map((bank) => bank.name))}</bdi>
        {' · '}
        {fill(t('invites.until'), { date: until })}
      </MutedText>
      {props.actions}
    </Stack>
  );
}

/** A pending invitation: accepted with the owner's one-time code (M49), or declined. */
function PendingActions({ id, reload }: { id: string; reload(): void }) {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const accept = useAction(async () => {
    await acceptInvite(id, code);
    reload();
  });
  const decline = useAction(async () => {
    await decideInvite(id, 'decline');
    reload();
  });
  return (
    <Stack>
      <TextField
        label={t('invites.code')}
        hint={t('invites.code.hint')}
        value={code}
        autoComplete="off"
        onChange={(event) => setCode(event.target.value)}
      />
      <Row>
        <Button busy={accept.busy} disabled={code.trim() === ''} onClick={() => void accept.run()}>
          {t('invites.accept')}
        </Button>
        <Button variant="secondary" busy={decline.busy} onClick={() => void decline.run()}>
          {t('invites.decline')}
        </Button>
      </Row>
      {accept.error && <Alert tone="error">{t('invites.code.wrong')}</Alert>}
      {decline.error && <Alert tone="error">{t(decline.error)}</Alert>}
    </Stack>
  );
}

function Received({ lists, reload }: { lists: Lists; reload(): void }) {
  const { t } = useI18n();
  if (lists.received.length === 0) return <MutedText>{t('invites.none')}</MutedText>;
  return (
    <Stack>
      {lists.received.map((invite) => (
        <InviteRow
          key={invite.id}
          who={fill(t('invites.from'), { name: invite.ownerName })}
          banks={invite.banks}
          status={invite.status}
          expiresAt={invite.expiresAt}
          actions={invite.status === 'pending' && <PendingActions id={invite.id} reload={reload} />}
        />
      ))}
    </Stack>
  );
}

function Sent({ lists, reload }: { lists: Lists; reload(): void }) {
  const { t } = useI18n();
  const revoke = useAction(async (id: string) => {
    await decideInvite(id, 'revoke');
    reload();
  });
  if (lists.sent.length === 0) return <MutedText>{t('invites.none')}</MutedText>;
  return (
    <Stack>
      {lists.sent.map((invite) => (
        <InviteRow
          key={invite.id}
          who={invite.email}
          banks={invite.banks}
          status={invite.status}
          expiresAt={invite.expiresAt}
          actions={
            (invite.status === 'pending' || invite.status === 'active') && (
              <ConfirmButton
                label={t('invites.revoke')}
                confirmLabel={t('invites.revoke.confirm')}
                busy={revoke.busy}
                onConfirm={() => void revoke.run(invite.id)}
              />
            )
          }
        />
      ))}
    </Stack>
  );
}

/** The owner's invitation: an e-mail, some of their banks, and how long (M43, DEC-51). */
function InviteForm({ onSent }: { onSent(): void }) {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [bankIds, setBankIds] = useState<string[]>([]);
  const [days, setDays] = useState(30);
  const [code, setCode] = useState<string | null>(null);
  const send = useAction(async () => {
    setCode((await sendInvite(email, bankIds, days)).code);
    setEmail('');
    setBankIds([]);
    onSent();
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send.run();
  };
  return (
    <form className="qb-stack" onSubmit={submit} noValidate>
      <TextField
        label={t('invites.email')}
        type="email"
        value={email}
        error={send.fieldErrors['email'] ? t(send.fieldErrors['email']) : undefined}
        onChange={(event) => setEmail(event.target.value)}
      />
      <MutedText>{t('invites.banks')}</MutedText>
      <OwnBankChecks chosen={bankIds} onChange={setBankIds} />
      <TextField
        label={t('invites.days')}
        type="number"
        min={1}
        max={365}
        value={days}
        onChange={(event) => setDays(Number(event.target.value))}
      />
      {send.error && <Alert tone="error">{t(send.error)}</Alert>}
      {code && (
        <Alert tone="info">
          {t('invites.code.give')} <CodeText>{code}</CodeText>
        </Alert>
      )}
      <Button type="submit" busy={send.busy} disabled={email === '' || bankIds.length === 0}>
        {t('invites.send')}
      </Button>
    </form>
  );
}

/** Studying together (M43): inviting people to some banks, and the invitations one received. */
export function InvitesScreen() {
  const { t } = useI18n();
  const { state, reload } = useQuery(useCallback(() => fetchInvites(), []));
  return (
    <NarrowColumn>
      <Heading>{t('invites.title')}</Heading>
      <MutedText>{t('invites.intro')}</MutedText>
      <Card>
        <InviteForm onSent={reload} />
      </Card>
      {state.status === 'ready' && (
        <>
          <Subtitle>{t('invites.received')}</Subtitle>
          <Received lists={state.data} reload={reload} />
          <Subtitle>{t('invites.sent')}</Subtitle>
          <Sent lists={state.data} reload={reload} />
        </>
      )}
    </NarrowColumn>
  );
}
