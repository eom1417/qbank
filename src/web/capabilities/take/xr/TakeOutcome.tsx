import type { TakeResultResponse } from '../../../../contracts/take.js';
import {
  DataTable,
  EmptyState,
  Stat,
  Stats,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { CircleCheck, Hourglass, Info } from '../../../design-system/components/xr/core/icons.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { usePercent } from '../../../platform/i18n/percent.js';
import type { AttemptApi } from '../api.js';
import { ExplanationPictures } from '../ExplanationPictures.js';

type Item = NonNullable<TakeResultResponse['items']>[number];
type PictureApi = Pick<AttemptApi, 'picture'>;

/** When more, or anything, will be shown (after some hours, or when the share ends). */
function useLater(moreAt: string | null) {
  const { moment } = useDates();
  return moreAt === null ? null : moment(moreAt);
}

/** Each answer as revealed: the key, and whether the person's answer was right. */
function Answers({ items }: { items: readonly Item[] }) {
  const { t } = useI18n();
  const word = (r: Item) => {
    if (r.chosen.length === 0) return t('xr.outcome.unanswered');
    return t(r.correct ? 'xr.outcome.correct' : 'xr.outcome.incorrect');
  };
  const cols: Column<Item>[] = [
    { key: 'n', label: '#', numeric: true, render: (r) => r.position + 1 },
    { key: 'a', label: t('xr.results.col.key'), render: (r) => r.answers.join(', ') },
    { key: 'o', label: t('xr.results.col.mine'), render: word },
  ];
  return (
    <DataTable
      caption={t('xr.take.answers')}
      columns={cols}
      rows={items}
      rowKey={(r) => String(r.position)}
    />
  );
}

/** Where the share explains, each explanation with its own pictures (M34). */
function Explanations({ api, items }: { api: PictureApi; items: readonly Item[] }) {
  const explained = items.filter((i) => i.explanation !== null);
  if (explained.length === 0) return null;
  return (
    <ol className="x-policy">
      {explained.map((item) => (
        <li key={item.position} value={item.position + 1}>
          <p dir="auto">{item.explanation}</p>
          <ExplanationPictures api={api} ids={item.pictureIds} />
        </li>
      ))}
    </ol>
  );
}

/** Nothing released yet: submitted, and when (if ever) results will show. */
function Held({ later }: { later: string | null }) {
  const { t } = useI18n();
  const body = later ? `${t('take.result.laterAt')} ${later}` : t('xr.take.notReleased');
  return <EmptyState icon={Hourglass} title={t('xr.take.submitted')} body={body} />;
}

/** A take's result (S-27), shown exactly as far as the server's policy reveals, nothing more. */
export function TakeOutcome({ api, result }: { api: PictureApi; result: TakeResultResponse }) {
  const { t } = useI18n();
  const percent = usePercent();
  const later = useLater(result.moreAt);
  const { score, items } = result;
  if (!score && !items) return <Held later={later} />;
  const passed = score ? score.passed : null;
  return (
    <>
      <h1 className="x-page-title">{t('take.result.title')}</h1>
      {score && (
        <Stats label={t('xr.take.result')}>
          <Stat
            label={t('xr.results.score')}
            value={percent(score.percent)}
            detail={fill(t('xr.take.ofTotal'), { correct: score.correct, total: score.total })}
          />
        </Stats>
      )}
      {passed !== null && (
        <Callout icon={CircleCheck}>
          {t(passed ? 'take.result.passed' : 'take.result.notPassed')}
        </Callout>
      )}
      {items && <Answers items={items} />}
      {items && <Explanations api={api} items={items} />}
      {later && <Callout icon={Info}>{`${t('take.result.moreAt')} ${later}`}</Callout>}
      <p className="x-hint">{t('xr.take.close')}</p>
    </>
  );
}
