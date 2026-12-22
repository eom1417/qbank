import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  CalendarDays,
  ClipboardCheck,
  Target,
} from '../../../design-system/components/xr/core/icons.js';
import { Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { arQuestions, enQuestions } from '../../count-words.js';
import { useL, type L } from '../../l10n.js';
import { useDb } from '../../sim/db.js';
import type { Round } from '../../sim/data-sharing.js';

export function roundKind(round: Round, l: L) {
  if (round.kind === 'weekly-review') return l('Weekly review', 'مراجعة أسبوعية');
  if (round.kind === 'weekly-exam') return l('Weekly exam', 'اختبار أسبوعي');
  return l('Monthly assessment', 'تقييم شهري');
}

export function roundWindow(round: Round, l: L) {
  if (round.opensInDays > 0)
    return l(`Opens in ${round.opensInDays} days`, `يفتح بعد ${round.opensInDays} أيام`);
  return l(
    `Open · closes in ${round.closesInDays} days`,
    `مفتوح · يغلق بعد ${round.closesInDays} أيام`,
  );
}

/** Weekly reviews, weekly exams and monthly assessments this account takes part in. */
export function RoundsList() {
  const l = useL();
  const d = useDb();
  const icon = (r: Round) =>
    r.kind === 'monthly' ? ClipboardCheck : r.kind === 'weekly-exam' ? Target : CalendarDays;
  const state = (r: Round) => {
    const s = d.sessions.find((x) => x.id === r.sessionId);
    if (s?.finished) return <Badge tone="success">{l('Done', 'منجز')}</Badge>;
    if (s) return <Badge tone="accent">{l('In progress', 'قيد التقدم')}</Badge>;
    return <Badge>{r.opensInDays > 0 ? l('Upcoming', 'قادم') : l('Open', 'مفتوح')}</Badge>;
  };
  return (
    <Rows label={l('Rounds', 'الجولات')}>
      {d.rounds.map((r) => (
        <Row
          key={r.id}
          icon={icon(r)}
          title={roundKind(r, l)}
          meta={`${roundWindow(r, l)} · ${l(`${enQuestions(r.count)} · ${r.minutes} min`, `${arQuestions(r.count)} · ${r.minutes} دقيقة`)}`}
          aside={state(r)}
          href={`#/round?id=${r.id}`}
        />
      ))}
    </Rows>
  );
}
