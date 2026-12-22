import { useCallback, useState } from 'react';
import { Email } from '../../../../contracts/identity.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { TriangleExclamationPoint } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchBanks } from '../../library/api.js';
import { fetchBooks, sendInvite } from '../api.js';
import { CodeOnce } from './CodeOnce.js';

/** Who is invited, to which of the owner's banks, and which book editions (none = all). */
export interface InviteDraft {
  email: string;
  banks: string[];
  years: number[];
}

export const EMPTY_INVITE: InviteDraft = { email: '', banks: [], years: [] };
/** How long an invitation may wait to be accepted (the server's default). */
const INVITE_DAYS = 30;

const validEmail = (email: string) => Email.safeParse(email.trim()).success;

/** The edition years of these banks' books, newest first. */
function useYears(bankIds: readonly string[]) {
  const key = bankIds.join(',');
  const books = useQuery(
    useCallback(() => (key ? fetchBooks(key.split(',')) : Promise.resolve({ books: [] })), [key]),
  );
  const list = books.state.status === 'ready' ? books.state.data.books : [];
  const years = new Set(list.flatMap((b) => (b.editionYear === null ? [] : [b.editionYear])));
  return [...years].sort((a, b) => b - a).map((y) => ({ value: y, label: String(y) }));
}

interface FieldsProps {
  draft: InviteDraft;
  onDraft(next: InviteDraft): void;
  error: string | undefined;
}

function InviteFields({ draft, onDraft, error }: FieldsProps) {
  const { t } = useI18n();
  const banks = useQuery(useCallback(() => fetchBanks(), []));
  const own = banks.state.status === 'ready' ? banks.state.data.banks : [];
  const toggle = (id: string, on: boolean) => {
    const next = on ? [...draft.banks, id] : draft.banks.filter((y) => y !== id);
    onDraft({ ...draft, banks: next, years: [] });
  };
  const years = useYears(draft.banks.length ? draft.banks : own.map((b) => b.id));
  return (
    <div className="x-form">
      <TextField
        label={t('xr.share.invite.email')}
        type="email"
        value={draft.email}
        onChange={(email) => onDraft({ ...draft, email })}
        error={error}
      />
      <span className="x-field-label">{t('xr.share.invite.banks')}</span>
      {own.map((b) => (
        <Checkbox
          key={b.id}
          label={<bdi>{b.name}</bdi>}
          checked={draft.banks.includes(b.id)}
          onChange={(on) => toggle(b.id, on)}
        />
      ))}
      <span className="x-field-label">{t('xr.share.invite.years')}</span>
      <Chips
        label={t('xr.share.invite.yearsLabel')}
        options={years}
        selected={draft.years}
        onChange={(next) => onDraft({ ...draft, years: next })}
      />
      <p className="x-hint">{t('xr.share.invite.permissions')}</p>
    </div>
  );
}

interface InviteFormProps {
  open: boolean;
  /** Filled in when sending an expired invitation again. */
  initial: InviteDraft;
  onClose(): void;
  onSent(): void;
}

/** The draft, its e-mail check and the send; the code comes back once. */
function useInviteSend(initial: InviteDraft, onSent: () => void) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<InviteDraft>(initial);
  const [tried, setTried] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const send = useAction(async () => {
    const sent = await sendInvite(draft.email.trim(), draft.banks, INVITE_DAYS, draft.years);
    setCode(sent.code);
    onSent();
  });
  const fieldError = send.fieldErrors['email'];
  const bad = tried && !validEmail(draft.email);
  const submit = () => {
    setTried(true);
    if (validEmail(draft.email) && draft.banks.length) void send.run();
  };
  const reset = () => {
    setDraft(EMPTY_INVITE);
    setTried(false);
    setCode(null);
  };
  return {
    draft,
    setDraft,
    code,
    submit,
    reset,
    busy: send.busy,
    emailError: bad ? t('xr.share.invite.email.bad') : fieldError && t(fieldError),
    error: fieldError ? null : send.error,
  };
}

/** Invite someone to study banks, scoped to books by edition year; owner-only (M43, BE-23). */
export function InviteForm({ open, initial, onClose, onSent }: InviteFormProps) {
  const { t } = useI18n();
  const form = useInviteSend(initial, onSent);
  const close = () => {
    form.reset();
    onClose();
  };
  const footer = form.code ? (
    <Button variant="primary" onClick={close}>
      {t('xr.share.done')}
    </Button>
  ) : (
    <Button
      variant="primary"
      disabled={form.draft.banks.length === 0 || form.busy}
      onClick={form.submit}
    >
      {t('xr.share.invite.send')}
    </Button>
  );
  return (
    <Dialog
      open={open}
      onClose={close}
      title={t('xr.share.invite.title')}
      closeLabel={t('xr.share.close')}
      variant="drawer"
      footer={footer}
    >
      {form.code && <CodeOnce code={form.code} />}
      {!form.code && (
        <InviteFields draft={form.draft} onDraft={form.setDraft} error={form.emailError} />
      )}
      {form.error && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t(form.error)}
        </Callout>
      )}
    </Dialog>
  );
}
