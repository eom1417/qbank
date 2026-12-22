import { useState } from 'react';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { setGoal } from '../../sim/account-actions.js';
import { useDb } from '../../sim/db.js';
import { PushPermission } from './PushPermission.js';

const ZONES = ['Asia/Riyadh', 'Asia/Dubai', 'Africa/Cairo', 'Europe/London', 'UTC'];

function targetError(text: string, l: (en: string, ar: string) => string) {
  if (text === '') return undefined;
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= 2000
    ? undefined
    : l('Enter a whole number from 1 to 2000.', 'أدخل عددًا صحيحًا من 1 إلى 2000.');
}

function WeeklyGoal() {
  const l = useL();
  const g = useDb().goal;
  const weekday = new Intl.DateTimeFormat(l('en-GB', 'ar-u-nu-latn'), { weekday: 'short' });
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
    value: d,
    label: weekday.format(Date.UTC(2023, 0, 1 + d)),
  }));
  const [target, setTarget] = useState(g.target === null ? '' : String(g.target));
  const error = targetError(target, l);
  const onTarget = (text: string) => {
    setTarget(text);
    if (targetError(text, l) === undefined) setGoal({ target: text === '' ? null : Number(text) });
  };
  return (
    <PageSection title={l('Weekly goal', 'الهدف الأسبوعي')}>
      <div className="proto-form">
        <TextField
          type="number"
          label={l('Questions per week', 'أسئلة في الأسبوع')}
          hint={l(
            'Counts each question once a week. Leave empty for no goal.',
            'يُحسب كل سؤال مرة في الأسبوع. اتركه فارغًا لعدم وضع هدف.',
          )}
          value={target}
          error={error}
          onChange={onTarget}
        />
        <Chips
          label={l('Study days', 'أيام الدراسة')}
          options={days}
          selected={g.days}
          onChange={(next) => setGoal({ days: next })}
        />
      </div>
    </PageSection>
  );
}

function Reminders() {
  const l = useL();
  const g = useDb().goal;
  const reminder = (i: number, time: string) => {
    const next = [g.reminders[0] ?? '', g.reminders[1] ?? ''];
    next[i] = time;
    setGoal({ reminders: next.filter(Boolean) });
  };
  return (
    <PageSection title={l('Reminders', 'التذكيرات')}>
      <div className="proto-form">
        <TextField
          type="time"
          label={l('First reminder', 'التذكير الأول')}
          value={g.reminders[0] ?? ''}
          onChange={(t) => reminder(0, t)}
        />
        <TextField
          type="time"
          label={l('Second reminder (optional)', 'التذكير الثاني (اختياري)')}
          value={g.reminders[1] ?? ''}
          onChange={(t) => reminder(1, t)}
        />
        <SelectField
          label={l('Time zone', 'المنطقة الزمنية')}
          value={g.timeZone}
          options={ZONES.map((z) => ({ value: z, label: z }))}
          onChange={(timeZone) => setGoal({ timeZone })}
        />
        <PushPermission />
      </div>
    </PageSection>
  );
}

/** Weekly goal, study days and reminders, in the learner's own time zone. */
export function GoalSettings() {
  return (
    <>
      <WeeklyGoal />
      <Reminders />
    </>
  );
}
