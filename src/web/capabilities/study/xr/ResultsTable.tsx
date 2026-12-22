import type { SessionResponse, SummaryItem } from '../../../../contracts/study.js';
import type { Column } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  CircleCheck,
  CircleX,
  Flag,
  Minus,
} from '../../../design-system/components/xr/core/icons.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { reviewPath } from './session-title.js';

/** Right or not in words with its icon, never colour alone; nothing while it may not be told. */
function OutcomeWord({ outcome }: { outcome: SummaryItem['outcome'] }) {
  const { t } = useI18n();
  if (outcome === 'correct')
    return (
      <Badge tone="success" icon={CircleCheck}>
        {t('xr.outcome.correct')}
      </Badge>
    );
  if (outcome === 'incorrect')
    return (
      <Badge tone="danger" icon={CircleX}>
        {t('xr.outcome.incorrect')}
      </Badge>
    );
  if (outcome === 'unanswered') return <Badge icon={Minus}>{t('xr.outcome.unanswered')}</Badge>;
  return <>—</>;
}

const letters = (list: readonly string[] | null) =>
  list && list.length > 0 ? list.join(', ') : '—';

/** The question table of a result: each row opens the session for review at its question. */
export function useQuestionColumns(session: SessionResponse): Column<SummaryItem>[] {
  const { t } = useI18n();
  return [
    {
      key: 'n',
      label: '#',
      numeric: true,
      render: (r) => <a href={reviewPath(session.id, r.position)}>{r.position + 1}</a>,
    },
    {
      key: 'printed',
      label: t('xr.results.col.printed'),
      secondary: true,
      render: (r) => <bdi>{r.printed ? fill(t('xr.q.no'), { n: r.printed }) : ''}</bdi>,
    },
    {
      key: 'result',
      label: t('xr.results.col.result'),
      render: (r) => <OutcomeWord outcome={r.outcome} />,
    },
    { key: 'mine', label: t('xr.results.col.mine'), render: (r) => letters(r.chosen) },
    { key: 'key', label: t('xr.results.col.key'), render: (r) => letters(r.answers) },
    {
      key: 'flag',
      label: t('xr.results.col.flag'),
      secondary: true,
      render: (r) =>
        r.flagged ? (
          <Flag className="x-icon x-icon--s" aria-label={t('xr.results.flagged')} />
        ) : null,
    },
  ];
}
