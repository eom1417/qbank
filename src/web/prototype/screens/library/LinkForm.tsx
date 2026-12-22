import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Link2, ShieldCheck } from '../../../design-system/components/xr/core/icons.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb } from '../../sim/db.js';
import type { ShareLink } from '../../sim/data-sharing.js';
import { bankQuestions } from '../../sim/library-actions.js';
import { createLink, policyLines } from '../../sim/sharing-actions.js';

type Draft = Omit<ShareLink, 'id' | 'status' | 'taken'>;
const START: Draft = {
  title: '',
  kind: 'exam',
  bankId: 'cardio',
  count: 14,
  minutes: 10,
  attempts: 1,
  reveal: 'score',
  askName: true,
  closesInDays: 7,
};

/** The policy as the receiver will read it, updated live while the owner chooses. */
export function PolicyCard({
  link,
  reader = 'owner',
}: {
  link: Draft;
  reader?: 'owner' | 'receiver';
}) {
  const l = useL();
  return (
    <Callout icon={ShieldCheck}>
      <ul className="proto-policy">
        {policyLines(link, l, reader).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Callout>
  );
}

function options(l: L) {
  return {
    minutes: [
      { value: '0', label: l('No limit', 'دون حد') },
      { value: '10', label: l('10 min', '10 دقائق') },
      { value: '20', label: l('20 min', '20 دقيقة') },
      { value: '30', label: l('30 min', '30 دقيقة') },
    ],
    attempts: ['1', '2', '3'].map((v) => ({ value: v, label: v })),
    reveal: [
      { value: 'score' as const, label: l('Score only', 'الدرجة فقط') },
      { value: 'answers' as const, label: l('Score and answers', 'الدرجة والإجابات') },
      { value: 'nothing' as const, label: l('Nothing until released', 'لا شيء حتى النشر') },
    ],
  };
}

type FieldProps = { draft: Draft; set(patch: Partial<Draft>): void };

function LinkLimits({ draft, set }: FieldProps) {
  const l = useL();
  const o = options(l);
  return (
    <>
      <SelectField
        label={l('Time', 'الوقت')}
        value={String(draft.minutes ?? 0)}
        options={o.minutes}
        onChange={(m) => set({ minutes: Number(m) || null })}
      />
      <SelectField
        label={l('Attempts per person', 'المحاولات لكل شخص')}
        value={String(draft.attempts)}
        options={o.attempts}
        onChange={(a) => set({ attempts: Number(a) })}
      />
      <SelectField
        label={l('What they see after', 'ما يرونه بعد الإنهاء')}
        value={draft.reveal}
        options={o.reveal}
        onChange={(reveal) => set({ reveal })}
      />
      <Switch
        label={l('Ask for a name', 'اطلب اسمًا')}
        checked={draft.askName}
        onChange={(askName) => set({ askName })}
      />
    </>
  );
}

function LinkFields({ draft, set }: FieldProps) {
  const l = useL();
  const banks = useDb()
    .banks.filter((b) => !b.sharedBy && !b.archived)
    .map((b) => ({ value: b.id, label: b.name }));
  const kinds = [
    { value: 'exam' as const, label: l('Exam', 'اختبار') },
    { value: 'practice' as const, label: l('Practice', 'تدريب') },
  ];
  return (
    <div className="proto-form">
      <TextField
        label={l('Title they will see', 'العنوان الظاهر لهم')}
        value={draft.title}
        onChange={(title) => set({ title })}
      />
      <Segmented
        label={l('Kind', 'النوع')}
        value={draft.kind}
        segments={kinds}
        onChange={(kind) => set({ kind })}
      />
      <SelectField
        label={l('Bank', 'البنك')}
        value={draft.bankId}
        options={banks}
        onChange={(bankId) => set({ bankId })}
      />
      <LinkLimits draft={draft} set={set} />
    </div>
  );
}

/** Create share (side panel): settings → plain-language policy preview → link. */
export function LinkForm({ open, onClose }: { open: boolean; onClose(): void }) {
  const l = useL();
  const d = useDb();
  const [draft, setDraft] = useState<Draft>(START);
  const [made, setMade] = useState<string | null>(null);
  const link = { ...draft, count: bankQuestions(d, draft.bankId).length };
  const set = (patch: Partial<Draft>) => setDraft((x) => ({ ...x, ...patch }));
  const close = () => {
    setDraft(START);
    setMade(null);
    onClose();
  };
  const create = () =>
    setMade(
      createLink({ ...link, title: draft.title.trim() || l('Untitled link', 'رابط دون عنوان') }),
    );
  const footer = made ? (
    <Button variant="primary" icon={Link2} onClick={() => go(`#/t?token=${made}`)}>
      {l('Open the link as a receiver', 'افتح الرابط كمستلم')}
    </Button>
  ) : (
    <Button variant="primary" onClick={create}>
      {l('Create link', 'أنشئ الرابط')}
    </Button>
  );
  return (
    <Dialog
      open={open}
      onClose={close}
      title={l('New link', 'رابط جديد')}
      closeLabel={l('Close', 'إغلاق')}
      variant="drawer"
      footer={footer}
    >
      {made && (
        <p className="proto-code">{`${location.origin}${location.pathname}#/t?token=${made}`}</p>
      )}
      {!made && <LinkFields draft={draft} set={set} />}
      <PolicyCard link={link} />
    </Dialog>
  );
}
