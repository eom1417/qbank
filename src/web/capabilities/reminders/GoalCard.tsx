import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { GoalSchedule, WeeklyGoalResponse } from '../../../contracts/reminders.js';
import {
  Alert,
  Button,
  Card,
  Meter,
  MutedText,
  Row,
  Stack,
  Subtitle,
  TextField,
} from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { fill } from '../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../platform/i18n/i18n.js';
import { useSession } from '../identity/session.js';
import { fetchGoal, fetchPushKey, saveGoal, sendTestPush } from './api.js';
import { currentPush, disablePush, enablePush, pushSupported } from './browser-push.js';
import { browserZone, GoalScheduleFields } from './GoalScheduleFields.js';

/** This browser's reminder state, and the two actions on it (M44). */
function usePush(publicKey: string, accountId: string) {
  const [on, setOn] = useState<boolean | null>(null);
  const [note, setNote] = useState<MessageKey | null>(null);
  useEffect(() => {
    void currentPush().then(
      (subscription) => setOn(subscription !== null),
      () => setOn(false),
    );
  }, []);
  const toggle = useAction(async () => {
    if (on) await disablePush();
    else if ((await enablePush(publicKey, accountId)) === 'denied')
      return setNote('goal.push.denied');
    setNote(null);
    setOn(!on);
  });
  const test = useAction(async () => {
    const { sent } = await sendTestPush();
    setNote(sent > 0 ? 'goal.push.tested' : 'goal.push.none');
  });
  return { on, note, toggle, test, error: toggle.error ?? test.error };
}

/** Reminders on this browser: on, off, or why not (M44). Never claims a phone was reached. */
function PushControls({ publicKey }: { publicKey: string }) {
  const { t } = useI18n();
  const { state } = useSession();
  const accountId = state.status === 'signed-in' ? state.account.id : '';
  const { on, note, toggle, test, error } = usePush(publicKey, accountId);
  return (
    <Stack>
      <MutedText>{t('goal.push.about')}</MutedText>
      <Row>
        <Button variant="secondary" busy={toggle.busy} onClick={() => void toggle.run()}>
          {t(on ? 'goal.push.off' : 'goal.push.on')}
        </Button>
        {on && (
          <Button variant="secondary" busy={test.busy} onClick={() => void test.run()}>
            {t('goal.push.test')}
          </Button>
        )}
      </Row>
      {note && <Alert tone="info">{t(note)}</Alert>}
      {error && <Alert tone="error">{t(error)}</Alert>}
    </Stack>
  );
}

/** Reminders when this browser and this server can do them. */
function Reminders() {
  const { t } = useI18n();
  const key = useQuery(useCallback(() => fetchPushKey(), [])).state;
  const publicKey = key.status === 'ready' ? key.data.publicKey : null;
  if (key.status === 'loading') return null;
  if (!pushSupported() || !publicKey) return <MutedText>{t('goal.push.unavailable')}</MutedText>;
  return <PushControls publicKey={publicKey} />;
}

function GoalForm({ goal, onSaved }: { goal: WeeklyGoalResponse; onSaved(): void }) {
  const { t } = useI18n();
  const [questions, setQuestions] = useState(goal.questions);
  const [schedule, setSchedule] = useState<GoalSchedule>({
    ...{ bankIds: goal.bankIds, days: goal.days, times: goal.times },
    timeZone: goal.times.length === 0 && goal.timeZone === 'UTC' ? browserZone() : goal.timeZone,
  });
  const save = useAction(async () => {
    await saveGoal({ questions, ...schedule });
    onSaved();
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save.run();
  };
  return (
    <form className="qb-stack" onSubmit={submit} noValidate>
      <TextField
        label={t('goal.questions')}
        hint={t('goal.questions.hint')}
        type="number"
        min={0}
        max={2000}
        value={questions}
        error={save.fieldErrors['questions'] ? t(save.fieldErrors['questions']) : undefined}
        onChange={(event) => setQuestions(Number(event.target.value))}
      />
      <GoalScheduleFields value={schedule} onChange={setSchedule} errors={save.fieldErrors} />
      {save.error && <Alert tone="error">{t(save.error)}</Alert>}
      <Button type="submit" variant="secondary" busy={save.busy}>
        {t('goal.save')}
      </Button>
    </form>
  );
}

/** The week's goal of answered questions, its progress, and reminders (M44, DEC-52). */
export function GoalCard() {
  const { t } = useI18n();
  const { state, reload } = useQuery(useCallback(() => fetchGoal(), []));
  if (state.status !== 'ready') return null;
  const goal = state.data;
  const percent = goal.questions > 0 ? Math.round((goal.done / goal.questions) * 100) : 0;
  return (
    <Card>
      <Stack>
        <Subtitle>{t('goal.title')}</Subtitle>
        {goal.questions > 0 && (
          <>
            <Meter percent={percent} label={t('goal.progress')} />
            <MutedText>{fill(t('goal.done'), { done: goal.done, goal: goal.questions })}</MutedText>
          </>
        )}
        <GoalForm key={JSON.stringify(goal)} goal={goal} onSaved={reload} />
        <Reminders />
      </Stack>
    </Card>
  );
}
