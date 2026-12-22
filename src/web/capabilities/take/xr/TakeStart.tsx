import { useState } from 'react';
import type { TakeLandingResponse } from '../../../../contracts/take.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  Ban,
  CalendarDays,
  Pause,
  Play,
  ShieldCheck,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { policySentences } from '../../channels/policy-sentences.js';
import type { StartInput } from '../api.js';

type Status = TakeLandingResponse['status'];

const CLOSED = {
  scheduled: { icon: CalendarDays, title: 'xr.take.scheduled', body: 'xr.take.scheduled.about' },
  paused: { icon: Pause, title: 'xr.take.paused', body: 'xr.take.paused.about' },
  ended: { icon: Ban, title: 'xr.take.closed', body: 'xr.take.closed.about' },
  archived: { icon: Ban, title: 'xr.take.closed', body: 'xr.take.closed.about' },
} as const;

/** A link that is not open: why, and what to do, in one sentence. */
function Closed({ status }: { status: Exclude<Status, 'active'> }) {
  const { t } = useI18n();
  const c = CLOSED[status];
  return <EmptyState icon={c.icon} title={t(c.title)} body={t(c.body)} />;
}

/** The share's whole policy in plain sentences, the same ones its owner approved (DEC-39). */
function PolicyCard({ landing }: { landing: TakeLandingResponse }) {
  const { t, locale } = useI18n();
  const date = (iso: string) =>
    new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const lines = policySentences(landing.kind, landing.policy, { t, date });
  return (
    <Callout icon={ShieldCheck}>
      <ul className="x-policy">
        {lines.map((line) => (
          <li key={line.id}>{line.text}</li>
        ))}
      </ul>
    </Callout>
  );
}

/** Only what the share asks: the name always, the id and the code when set; empty ones left out. */
function inputOf(fields: { name: string; personId: string; code: string }): StartInput {
  const optional = (key: 'personId' | 'code') =>
    fields[key].trim() ? { [key]: fields[key].trim() } : {};
  return { name: fields.name.trim(), ...optional('personId'), ...optional('code') };
}

function useStartForm(onStart: (input: StartInput) => Promise<void>) {
  const { t } = useI18n();
  const [fields, setFields] = useState({ name: '', personId: '', code: '' });
  const start = useAction(() => onStart(inputOf(fields)));
  const set = (key: keyof typeof fields) => (value: string) =>
    setFields((f) => ({ ...f, [key]: value }));
  const fieldError = (key: string) => {
    const error = start.fieldErrors[key];
    return error && t(error);
  };
  return { fields, set, start, fieldError };
}

type Form = ReturnType<typeof useStartForm>;

/** The name always; the id when the share asks for it, the code when it has one. */
function StartFields({
  form,
  audience,
}: {
  form: Form;
  audience: TakeLandingResponse['policy']['audience'];
}) {
  const { t } = useI18n();
  return (
    <>
      <TextField
        label={t('xr.take.name')}
        hint={t('xr.take.name.hint')}
        value={form.fields.name}
        error={form.fieldError('name')}
        onChange={form.set('name')}
      />
      {audience.askId && (
        <TextField
          label={t('take.form.personId')}
          hint={t('take.form.personIdHint')}
          value={form.fields.personId}
          error={form.fieldError('personId')}
          onChange={form.set('personId')}
        />
      )}
      {audience.access === 'code' && (
        <TextField
          label={t('take.form.code')}
          hint={t('take.form.codeHint')}
          value={form.fields.code}
          error={form.fieldError('code')}
          onChange={form.set('code')}
        />
      )}
    </>
  );
}

/** A shared link's landing (S-27): the rules first, the person's name, then Start. No account. */
export function TakeStart(props: {
  landing: TakeLandingResponse;
  onStart(input: StartInput): Promise<void>;
}) {
  const { t } = useI18n();
  const { landing } = props;
  const form = useStartForm(props.onStart);
  if (landing.status !== 'active') return <Closed status={landing.status} />;
  const missing = form.fields.name.trim().length < 2 || form.start.busy;
  return (
    <>
      <h1 className="x-page-title">
        <bdi>{landing.name}</bdi>
      </h1>
      <PolicyCard landing={landing} />
      <StartFields form={form} audience={landing.policy.audience} />
      {form.start.error && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t(form.start.error)}
        </Callout>
      )}
      <div className="x-actions">
        <Button
          variant="primary"
          icon={Play}
          disabled={missing}
          onClick={() => void form.start.run()}
        >
          {t('xr.take.start')}
        </Button>
      </div>
    </>
  );
}
