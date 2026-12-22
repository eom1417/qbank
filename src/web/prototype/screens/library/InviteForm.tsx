import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Copy, KeyRound } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useL, type L } from '../../l10n.js';
import { useDb } from '../../sim/db.js';
import { yearsIn } from '../../sim/pool.js';
import { sendInvite, validEmail } from '../../sim/sharing-actions.js';

function CodeOnce({ code }: { code: string }) {
  const l = useL();
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(true);
  };
  return (
    <Callout icon={KeyRound}>
      <p className="proto-code x-tnum">{code}</p>
      <p>
        {l(
          'Shown once. Send it to them with the invitation; it works one time.',
          'يظهر مرة واحدة. أرسله مع الدعوة؛ يعمل مرة واحدة.',
        )}
      </p>
      <Button size="compact" icon={Copy} onClick={copy}>
        {copied ? l('Copied', 'نُسخ') : l('Copy code', 'انسخ الرمز')}
      </Button>
    </Callout>
  );
}

const permissions = (l: L) =>
  l(
    'They can study and keep private marks and notes. They cannot edit, export, re-share or see originals.',
    'يمكنهم الدراسة والاحتفاظ بعلامات وملاحظات خاصة. لا يمكنهم التحرير أو التصدير أو إعادة المشاركة أو رؤية الأصول.',
  );

interface Draft {
  email: string;
  banks: string[];
  years: number[];
}

function InviteFields({
  draft,
  onDraft,
  error,
}: {
  draft: Draft;
  onDraft(next: Draft): void;
  error: string | undefined;
}) {
  const l = useL();
  const d = useDb();
  const own = d.banks.filter((b) => !b.sharedBy && !b.archived);
  const toggle = (id: string, on: boolean) =>
    onDraft({ ...draft, banks: on ? [...draft.banks, id] : draft.banks.filter((y) => y !== id) });
  const years = yearsIn(d, draft.banks).map((y) => ({ value: y, label: String(y) }));
  return (
    <div className="proto-form">
      <TextField
        label={l('Their e-mail', 'بريدهم')}
        type="email"
        value={draft.email}
        onChange={(email) => onDraft({ ...draft, email })}
        error={error}
      />
      <span className="x-field-label">{l('Banks they can study', 'البنوك التي يدرسونها')}</span>
      {own.map((b) => (
        <Checkbox
          key={b.id}
          label={<bdi>{b.name}</bdi>}
          checked={draft.banks.includes(b.id)}
          onChange={(on) => toggle(b.id, on)}
        />
      ))}
      <span className="x-field-label">
        {l('Book editions (none = all)', 'إصدارات الكتب (لا شيء = الكل)')}
      </span>
      <Chips
        label={l('Book editions', 'إصدارات الكتب')}
        options={years}
        selected={draft.years}
        onChange={(next) => onDraft({ ...draft, years: next })}
      />
      <p className="proto-hint">{permissions(l)}</p>
    </div>
  );
}

const EMPTY: Draft = { email: '', banks: [], years: [] };

/** Invite someone to study banks, scoped to books by edition year; owner-only. */
export function InviteForm({ open, onClose }: { open: boolean; onClose(): void }) {
  const l = useL();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [tried, setTried] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const bad = tried && !validEmail(draft.email);
  const error = bad
    ? l('Enter an e-mail address like name@example.com.', 'أدخل بريدًا مثل name@example.com.')
    : undefined;
  const send = () => {
    setTried(true);
    if (validEmail(draft.email) && draft.banks.length)
      setCode(sendInvite(draft.email.trim(), draft.banks, draft.years));
  };
  const close = () => {
    setDraft(EMPTY);
    setTried(false);
    setCode(null);
    onClose();
  };
  const footer = code ? (
    <Button variant="primary" onClick={close}>
      {l('Done', 'تم')}
    </Button>
  ) : (
    <Button variant="primary" disabled={draft.banks.length === 0} onClick={send}>
      {l('Send invitation', 'أرسل الدعوة')}
    </Button>
  );
  return (
    <Dialog
      open={open}
      onClose={close}
      title={l('Invite to study', 'ادعُ للدراسة')}
      closeLabel={l('Close', 'إغلاق')}
      variant="drawer"
      footer={footer}
    >
      {code && <CodeOnce code={code} />}
      {!code && <InviteFields draft={draft} onDraft={setDraft} error={error} />}
    </Dialog>
  );
}
