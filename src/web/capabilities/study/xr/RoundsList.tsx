import type { RoundKind, RoundSummary } from '../../../../contracts/study-rounds.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { CalendarDays, ClipboardCheck } from '../../../design-system/components/xr/core/icons.js';
import { Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useXrFormat } from './format.js';
import { daysLeft } from './round-period.js';

type T = ReturnType<typeof useI18n>['t'];

const KINDS: readonly RoundKind[] = ['weekly', 'monthly'];

export const roundKindName = (kind: RoundKind, t: T) =>
  t(kind === 'weekly' ? 'xr.rounds.weekly' : 'xr.rounds.monthly');

/** "Open · closes in 3 days": the round's current week or month, by the server's calendar. */
export function roundWindow(round: RoundSummary, kind: RoundKind, t: T) {
  const period = kind === 'weekly' ? round.week : round.month;
  return fill(t('xr.rounds.window'), { n: daysLeft(kind, period, Date.now()) });
}

/** The size and, for the timed monthly assessment, its minutes. */
export function useRoundLength() {
  const { t } = useI18n();
  const f = useXrFormat();
  return (round: RoundSummary, kind: RoundKind) =>
    kind === 'weekly'
      ? f.questions(round.weeklySize)
      : `${f.questions(round.monthlySize)} · ${fill(t('xr.rounds.minutes'), { n: round.monthlyMinutes })}`;
}

function StateBadge({ mine }: { mine: RoundSummary['weekly'] }) {
  const { t } = useI18n();
  if (mine?.finished) return <Badge tone="success">{t('xr.rounds.done')}</Badge>;
  if (mine) return <Badge tone="accent">{t('xr.rounds.progress')}</Badge>;
  return <Badge>{t('xr.rounds.open')}</Badge>;
}

/** Weekly reviews and monthly assessments this account takes part in (DEC-53). */
export function RoundsList({ rounds }: { rounds: readonly RoundSummary[] }) {
  const { t } = useI18n();
  const length = useRoundLength();
  if (rounds.length === 0)
    return <EmptyState icon={CalendarDays} title={t('xr.rounds.none')} body={t('rounds.intro')} />;
  return (
    <Rows label={t('xr.rounds.label')}>
      {rounds.flatMap((r) =>
        KINDS.map((kind) => (
          <Row
            key={`${r.id}-${kind}`}
            icon={kind === 'monthly' ? ClipboardCheck : CalendarDays}
            title={roundKindName(kind, t)}
            meta={
              <>
                <bdi>{r.name}</bdi> · {roundWindow(r, kind, t)} · {length(r, kind)}
              </>
            }
            aside={<StateBadge mine={r[kind]} />}
            href={`/study/rounds/${r.id}/${kind}`}
          />
        )),
      )}
    </Rows>
  );
}
