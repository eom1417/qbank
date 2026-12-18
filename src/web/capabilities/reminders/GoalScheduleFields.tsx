import type { GoalSchedule } from '../../../contracts/reminders.js';
import { Checkbox, Row, TextField } from '../../design-system/index.js';
import { useI18n, type MessageKey } from '../../platform/i18n/i18n.js';
import { OwnBankChecks } from '../study/BankChecks.js';

// M51 (§26): what a goal counts and when it reminds: banks, days, one or two times, time zone.

const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** The browser's own zone, offered when the goal has none of its own yet. */
export const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

interface Props {
  value: GoalSchedule;
  onChange(next: GoalSchedule): void;
  errors: Record<string, MessageKey>;
}

/** One or two local reminder times; an emptied field drops its time. */
function TimeFields(props: {
  times: readonly string[];
  error: string | undefined;
  onChange(at: 0 | 1, time: string): void;
}) {
  const { t } = useI18n();
  return (
    <Row>
      <TextField
        label={t('goal.time1')}
        type="time"
        value={props.times[0] ?? ''}
        error={props.error}
        onChange={(event) => props.onChange(0, event.target.value)}
      />
      <TextField
        label={t('goal.time2')}
        type="time"
        value={props.times[1] ?? ''}
        onChange={(event) => props.onChange(1, event.target.value)}
      />
    </Row>
  );
}

export function GoalScheduleFields({ value, onChange, errors }: Props) {
  const { t } = useI18n();
  const set = (patch: Partial<GoalSchedule>) => onChange({ ...value, ...patch });
  const toggleDay = (day: number) =>
    set({
      days: value.days.includes(day) ? value.days.filter((d) => d !== day) : [...value.days, day],
    });
  const setTime = (at: 0 | 1, time: string) => {
    const times = [value.times[0] ?? '', value.times[1] ?? ''];
    times[at] = time;
    set({ times: times.filter(Boolean) });
  };
  const error = (field: string) => (errors[field] ? t(errors[field]) : undefined);
  return (
    <details>
      <summary>{t('goal.schedule')}</summary>
      <fieldset className="qb-choices">
        <legend className="qb-field__label">{t('goal.banks')}</legend>
        <OwnBankChecks chosen={value.bankIds} onChange={(bankIds) => set({ bankIds })} />
      </fieldset>
      <fieldset className="qb-choices">
        <legend className="qb-field__label">{t('goal.days')}</legend>
        <Row>
          {DAYS.map((day) => (
            <Checkbox
              key={day}
              label={t(`goal.day.${day}`)}
              checked={value.days.includes(day)}
              onChange={() => toggleDay(day)}
            />
          ))}
        </Row>
      </fieldset>
      <TimeFields times={value.times} error={error('times')} onChange={setTime} />
      <TextField
        label={t('goal.timeZone')}
        hint={t('goal.timeZone.hint')}
        value={value.timeZone}
        maxLength={64}
        error={error('timeZone')}
        onChange={(event) => set({ timeZone: event.target.value })}
      />
    </details>
  );
}
