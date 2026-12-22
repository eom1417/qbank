import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { RotateCcw } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { go } from '../../router.js';
import { startSession } from '../../sim/actions.js';
import { dueForecast, type Answer } from '../../sim/insights.js';
import { baseId } from '../../sim/sessions.js';
import { useNow } from '../../sim/use-now.js';

interface Day {
  key: number;
  name: string;
  count: number;
}

const DAY = 86_400_000;

function reviewDue(answers: readonly Answer[], title: string) {
  const ids = [
    ...new Set(answers.filter((a) => a.outcome === 'incorrect').map((a) => baseId(a.questionId))),
  ];
  const config = { mode: 'tutor' as const, timing: 'none' as const, count: ids.length };
  go(`#/session?id=${startSession({ kind: 'review', title, config, questionIds: ids })}`);
}

/**
 * Review due in the next 7 days. Simulated: the real schedule is the server's spaced repetition
 * (DEC-12); here incorrect answers are spread across the week.
 */
export function DueForecast({ answers }: { answers: readonly Answer[] }) {
  const l = useL();
  const now = useNow(60_000);
  const weekday = new Intl.DateTimeFormat(l('en-GB', 'ar-u-nu-latn'), { weekday: 'long' });
  const rows: Day[] = dueForecast(answers).map((count, i) => ({
    key: i,
    name: i === 0 ? l('Today', 'اليوم') : weekday.format(now + i * DAY),
    count,
  }));
  const total = rows.reduce((n, r) => n + r.count, 0);
  const cols: Column<Day>[] = [
    { key: 'd', label: l('Day', 'اليوم'), render: (r) => r.name },
    { key: 'n', label: l('Due', 'المستحق'), numeric: true, render: (r) => r.count },
  ];
  const action = total > 0 && (
    <Button
      size="compact"
      icon={RotateCcw}
      onClick={() => reviewDue(answers, l('Due review', 'مراجعة المستحق'))}
    >
      {l('Review due', 'راجع المستحق')}
    </Button>
  );
  return (
    <PageSection
      title={l('Due for review · next 7 days · simulated', 'مستحق للمراجعة · 7 أيام · محاكاة')}
      actions={action}
    >
      {total === 0 ? (
        <p className="proto-hint">
          {l(
            'Nothing is due. Incorrect answers come back here for review.',
            'لا شيء مستحق. تعود الإجابات الخاطئة هنا للمراجعة.',
          )}
        </p>
      ) : (
        <DataTable
          caption={l('Due for review by day', 'المستحق حسب اليوم')}
          columns={cols}
          rows={rows}
          rowKey={(r) => String(r.key)}
        />
      )}
    </PageSection>
  );
}
