import { useState } from 'react';
import type { RoundKind, RoundSummary } from '../../../../contracts/study-rounds.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  CalendarDays,
  ClipboardCheck,
  Plus,
  Target,
} from '../../../design-system/components/xr/core/icons.js';
import { Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useXrFormat } from './format.js';
import { daysLeft } from './round-period.js';
import { RoundForm } from './RoundForm.js';

type T = ReturnType<typeof useI18n>['t'];

/** The round's kinds in the order the prototype lists them (DEC-53, DEC-67). */
export const ROUND_KINDS: readonly RoundKind[] = ['weekly', 'weekly_exam', 'monthly'];

const KIND_NAME = {
  weekly: 'xr.rounds.weekly',
  weekly_exam: 'xrg1.rounds.weeklyExam',
  monthly: 'xr.rounds.monthly',
} as const;

const KIND_ICON = { weekly: CalendarDays, weekly_exam: Target, monthly: ClipboardCheck };

export const roundKindName = (kind: RoundKind, t: T) => t(KIND_NAME[kind]);

/** The member's session of this period of the kind, if any. */
export const mySessionOf = (round: RoundSummary, kind: RoundKind) =>
  kind === 'weekly_exam' ? round.weeklyExam : round[kind];

/** "Open · closes in 3 days": the round's current week or month, by the server's calendar. */
export function roundWindow(round: RoundSummary, kind: RoundKind, t: T) {
  const period = kind === 'monthly' ? round.month : round.week;
  return fill(t('xr.rounds.window'), { n: daysLeft(kind, period, Date.now()) });
}

/**
 * What the set holds: the monthly assessment's size and minutes; the weekly sets are what the
 * sharing members gave (DEC-67), so no size is known before the week's set is drawn.
 */
export function useRoundLength() {
  const { t } = useI18n();
  const f = useXrFormat();
  return (round: RoundSummary, kind: RoundKind) => {
    if (kind === 'weekly') return t('xrg1.rounds.size.weekly');
    if (kind === 'weekly_exam') return t('xrg1.rounds.size.weeklyExam');
    return `${f.questions(round.monthlySize)} · ${fill(t('xr.rounds.minutes'), { n: round.monthlyMinutes })}`;
  };
}

function StateBadge({ mine }: { mine: RoundSummary['weekly'] }) {
  const { t } = useI18n();
  if (mine?.finished) return <Badge tone="success">{t('xr.rounds.done')}</Badge>;
  if (mine) return <Badge tone="accent">{t('xr.rounds.progress')}</Badge>;
  return <Badge>{t('xr.rounds.open')}</Badge>;
}

function RoundRows({ rounds }: { rounds: readonly RoundSummary[] }) {
  const { t } = useI18n();
  const length = useRoundLength();
  if (rounds.length === 0)
    return <EmptyState icon={CalendarDays} title={t('xr.rounds.none')} body={t('rounds.intro')} />;
  return (
    <Rows label={t('xr.rounds.label')}>
      {rounds.flatMap((r) =>
        ROUND_KINDS.map((kind) => (
          <Row
            key={`${r.id}-${kind}`}
            icon={KIND_ICON[kind]}
            title={roundKindName(kind, t)}
            meta={
              <>
                {rounds.length > 1 && (
                  <>
                    <bdi>{r.name}</bdi> ·{' '}
                  </>
                )}
                {roundWindow(r, kind, t)} · {length(r, kind)}
              </>
            }
            aside={<StateBadge mine={mySessionOf(r, kind)} />}
            href={`/study/rounds/${r.id}/${kind}`}
          />
        )),
      )}
    </Rows>
  );
}

/**
 * Weekly reviews, weekly exams and monthly assessments this account takes part in (DEC-53,
 * DEC-67), and the owner's way to set up a new round over their banks (M45).
 */
export function RoundsList(props: { rounds: readonly RoundSummary[]; onChanged(): void }) {
  const { t } = useI18n();
  const [making, setMaking] = useState(false);
  return (
    <>
      <RoundRows rounds={props.rounds} />
      <div className="x-actions">
        <Button icon={Plus} onClick={() => setMaking(true)}>
          {t('xrg1.rounds.new')}
        </Button>
      </div>
      <RoundForm open={making} onClose={() => setMaking(false)} onMade={props.onChanged} />
    </>
  );
}
