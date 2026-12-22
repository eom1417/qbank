import { useRef, useState } from 'react';
import type { WeeklyGoalRequest, WeeklyGoalResponse } from '../../../../contracts/reminders.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { errorMessageKey } from '../../../platform/api/messages.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { fetchGoal, saveGoal } from '../api.js';
import { paceOf } from '../goal-pace.js';
import { browserZone } from '../browser-zone.js';
import { PushPermission } from './PushPermission.js';

const ZONES = ['Asia/Riyadh', 'Asia/Dubai', 'Africa/Cairo', 'Europe/London', 'UTC'];
/** ISO weekdays, Sunday first; 1 January 2024 was a Monday. */
const DAYS = [7, 1, 2, 3, 4, 5, 6];
const MOST = 2000;

type Save = (change: Partial<WeeklyGoalRequest>) => void;

const validTarget = (text: string) => {
  const n = Number(text);
  return text === '' || (Number.isInteger(n) && n >= 1 && n <= MOST);
};

/** What the goal leaves for each study day left this week (GOL-02). */
function Pace({ goal }: { goal: WeeklyGoalResponse }) {
  const { t } = useI18n();
  const pace = paceOf(goal, new Date());
  if (!pace) return null;
  const text =
    pace.perDay === null
      ? fill(t('xr.goal.pace.noDays'), { n: pace.remaining })
      : fill(t('xr.goal.pace'), { n: pace.remaining, perDay: pace.perDay, days: pace.days });
  return <p className="x-hint">{text}</p>;
}

function WeeklyGoal({ goal, save }: { goal: WeeklyGoalResponse; save: Save }) {
  const { t } = useI18n();
  const { weekday } = useDates();
  const days = DAYS.map((d) => ({
    value: d,
    label: weekday(new Date(Date.UTC(2024, 0, d)).toISOString(), 'short'),
  }));
  const [target, setTarget] = useState(goal.questions ? String(goal.questions) : '');
  const onTarget = (text: string) => {
    setTarget(text);
    if (validTarget(text)) save({ questions: text === '' ? 0 : Number(text) });
  };
  return (
    <PageSection title={t('xr.goal.title')}>
      <div className="x-form">
        <TextField
          type="number"
          label={t('xr.goal.target')}
          hint={t('xr.goal.target.hint')}
          value={target}
          error={validTarget(target) ? undefined : t('xr.goal.target.error')}
          onChange={onTarget}
        />
        <Pace goal={goal} />
        <Chips
          label={t('xr.goal.days')}
          options={days}
          selected={goal.days}
          onChange={(next) => save({ days: next })}
        />
      </div>
    </PageSection>
  );
}

function Reminders({ goal, save }: { goal: WeeklyGoalResponse; save: Save }) {
  const { t } = useI18n();
  const zones = [...new Set([goal.timeZone, browserZone(), ...ZONES])];
  const reminder = (i: number, time: string) => {
    const next = [goal.times[0] ?? '', goal.times[1] ?? ''];
    next[i] = time;
    save({ times: next.filter(Boolean) });
  };
  return (
    <PageSection title={t('xr.goal.reminders')}>
      <div className="x-form">
        <TextField
          type="time"
          label={t('xr.goal.first')}
          value={goal.times[0] ?? ''}
          onChange={(time) => reminder(0, time)}
        />
        <TextField
          type="time"
          label={t('xr.goal.second')}
          value={goal.times[1] ?? ''}
          onChange={(time) => reminder(1, time)}
        />
        <SelectField
          label={t('goal.timeZone')}
          value={goal.timeZone}
          options={zones.map((z) => ({ value: z, label: z }))}
          onChange={(timeZone) => save({ timeZone })}
        />
        <PushPermission />
      </div>
    </PageSection>
  );
}

/**
 * Saves each change in order, so the server ends with the last one; `questions` is always the
 * latest wanted target, since the request must carry it.
 */
function useGoalSaver(loaded: WeeklyGoalResponse | null) {
  const [saved, setSaved] = useState<WeeklyGoalResponse | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const questions = useRef<number | null>(null);
  const goal = saved ?? loaded;
  const save: Save = (next) => {
    questions.current = next.questions ?? questions.current ?? goal?.questions ?? 0;
    const request = { ...next, questions: questions.current };
    queue.current = queue.current
      .then(() => saveGoal(request))
      .then(
        (fresh) => (setSaved(fresh), setError(null)),
        (failure: unknown) => setError(errorMessageKey(failure)),
      );
  };
  return { goal, save, error };
}

/**
 * Weekly goal of different questions, study days and reminders, in the learner's own time zone
 * (M44, M51, GOL-01/02). Every change is saved at once; what a change leaves out keeps its value.
 */
export function GoalSettings() {
  const { t } = useI18n();
  const { state } = useQuery(fetchGoal);
  const { goal, save, error } = useGoalSaver(state.status === 'ready' ? state.data : null);
  if (!goal) return null;
  return (
    <>
      <WeeklyGoal goal={goal} save={save} />
      <Reminders goal={goal} save={save} />
      {error && <InlineStatus tone="danger">{t(error)}</InlineStatus>}
    </>
  );
}
