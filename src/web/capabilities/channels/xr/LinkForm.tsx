import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import type { ShareSecretResponse, SharePolicy } from '../../../../contracts/sharing.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  Link2,
  ShieldCheck,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { QrCode } from '../../../design-system/components/xr/core/QrCode.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchBanks } from '../../library/api.js';
import { createShare, fetchExposure } from '../api.js';
import { policyLines, policyOf, type LinkDraft, type PeopleKind } from './link-policy.js';
import { advancedIssue, NO_ADVANCED, type LinkAdvanced } from './link-advanced.js';
import { LinkAdvancedFields } from './LinkAdvancedFields.js';
import { LinkLimits } from './LinkLimits.js';

const START: LinkDraft = {
  title: '',
  kind: 'exam',
  bankId: '',
  minutes: 10,
  attempts: 1,
  reveal: 'score',
  keepNames: true,
  advanced: NO_ADVANCED,
};

/** The policy as the receiver will read it, updated live while the owner chooses. */
function PolicyCard({ kind, policy }: { kind: PeopleKind; policy: SharePolicy }) {
  const i18n = useI18n();
  return (
    <Callout icon={ShieldCheck}>
      <ul className="x-policy">
        {policyLines(kind, policy, i18n, new Date()).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Callout>
  );
}

type Option = { value: string; label: string };
type FieldProps = { draft: LinkDraft; set(patch: Partial<LinkDraft>): void };

function LinkFields({ draft, set, banks }: FieldProps & { banks: Option[] }) {
  const { t } = useI18n();
  const kinds = [
    { value: 'exam' as const, label: t('xr.share.link.exam') },
    { value: 'practice' as const, label: t('xr.share.link.practice') },
  ];
  return (
    <div className="x-form">
      <TextField
        label={t('xr.share.link.title')}
        value={draft.title}
        onChange={(title) => set({ title })}
      />
      <Segmented
        label={t('xr.share.link.kind')}
        value={draft.kind}
        segments={kinds}
        onChange={(kind) => set({ kind })}
      />
      <SelectField
        label={t('xr.share.link.bank')}
        value={draft.bankId}
        options={banks}
        onChange={(bankId) => set({ bankId })}
      />
      <LinkLimits draft={draft} set={set} />
    </div>
  );
}

/** The owner's own banks, and the ready questions of the chosen one (what one attempt asks). */
function useLinkSources(bankId: string) {
  const banks = useQuery(useCallback(() => fetchBanks(), []));
  const list = banks.state.status === 'ready' ? banks.state.data.banks : [];
  const chosen = bankId || (list[0]?.id ?? '');
  const load = useCallback(
    () => (chosen ? fetchExposure(chosen, [], []) : Promise.resolve(null)),
    [chosen],
  );
  const ready = useQuery(load);
  const count = ready.state.status === 'ready' ? (ready.state.data?.inScope ?? 0) : 0;
  return { banks: list.map((b) => ({ value: b.id, label: b.name })), chosen, count };
}

/** The draft, its live policy, the rights confirmation and the create; the link comes once. */
function useLinkCreate(onMade: () => void, bankId = '') {
  const { t } = useI18n();
  const start = { ...START, bankId };
  const [draft, setDraft] = useState<LinkDraft>(start);
  const [rights, setRights] = useState(false);
  const [made, setMade] = useState<ShareSecretResponse | null>(null);
  const sources = useLinkSources(draft.bankId);
  const policy = policyOf(draft, sources.count, new Date());
  const create = useAction(async () => {
    const name = draft.title.trim() || t('xr.share.link.untitled');
    const request = { kind: draft.kind, name, policy, rightsConfirmed: true as const };
    setMade(await createShare(sources.chosen, request));
    onMade();
  });
  const reset = () => {
    setDraft(start);
    setRights(false);
    setMade(null);
  };
  return {
    draft: { ...draft, bankId: sources.chosen },
    set: (patch: Partial<LinkDraft>) => setDraft((x) => ({ ...x, ...patch })),
    setAdvanced: (patch: Partial<LinkAdvanced>) =>
      setDraft((x) => ({ ...x, advanced: { ...x.advanced, ...patch } })),
    ...{ rights, setRights, banks: sources.banks, policy, reset, create },
    canCreate: rights && sources.count > 0 && !create.busy && !advancedIssue(draft.advanced),
    link: made?.link ?? null,
  };
}

interface LinkFormProps {
  /** The bank chosen first (a bank's own sharing page); the owner may still pick another. */
  bankId?: string;
  open: boolean;
  onClose(): void;
  onMade(): void;
}

/** Create share (side panel): settings → plain-language policy preview → link. */
export function LinkForm({ bankId, open, onClose, onMade }: LinkFormProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const form = useLinkCreate(onMade, bankId);
  const { link } = form;
  const close = () => {
    form.reset();
    onClose();
  };
  const footer = link ? (
    <Button variant="primary" icon={Link2} onClick={() => void navigate(link)}>
      {t('xr.share.link.openAsReceiver')}
    </Button>
  ) : (
    <Button variant="primary" disabled={!form.canCreate} onClick={() => void form.create.run()}>
      {t('xr.share.link.create')}
    </Button>
  );
  return (
    <Dialog
      open={open}
      onClose={close}
      title={t('xr.share.link.new')}
      closeLabel={t('xr.share.close')}
      variant="drawer"
      footer={footer}
    >
      {link && <p className="x-code">{`${location.origin}${link}`}</p>}
      {link && <QrCode value={`${location.origin}${link}`} label={t('sharing.secret.qr')} />}
      {link && <p className="x-hint">{t('xr.share.link.once')}</p>}
      {!link && <LinkFields draft={form.draft} set={form.set} banks={form.banks} />}
      {!link && (
        <LinkAdvancedFields draft={form.draft} policy={form.policy} set={form.setAdvanced} />
      )}
      {!link && (
        <Checkbox
          label={t('sharing.form.rights')}
          checked={form.rights}
          onChange={form.setRights}
        />
      )}
      {form.create.error && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t(form.create.error)}
        </Callout>
      )}
      <PolicyCard kind={form.draft.kind} policy={form.policy} />
    </Dialog>
  );
}
