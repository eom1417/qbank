import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  PageSection,
  Row,
  Rows,
  RowsSection,
  type RowProps,
} from '../../../design-system/components/xr/shell/AppShell.js';
import {
  CalendarDays,
  FileUp,
  Mail,
  Target,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { questionCount, type Speaker } from '../../../platform/i18n/count-words.js';
import { useDates } from '../../../platform/i18n/dates.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { usePercent } from '../../../platform/i18n/percent.js';
import type { MessageKey } from '../../../platform/i18n/catalog-en.js';
import { importOutcome } from '../../../capabilities/help/import-outcome.js';
import { isFinished, jobCounts } from '../../../capabilities/sources/xr/job-view.js';
import {
  mySessionOf,
  ROUND_KINDS,
  roundKindName,
  roundWindow,
} from '../../../capabilities/study/xr/RoundsList.js';
import { sessionTitle } from '../../../capabilities/study/xr/session-title.js';
import type { HomeData } from './home-data.js';

type Item = RowProps & { key: string };
type T = (key: MessageKey) => string;

/** The rounds listed on Home; every round is in Study, Rounds. */
const MOST_ROUNDS = 2;

/** Rounds of this week or month the learner has not finished (M45–M46), with when each closes. */
function roundItems(rounds: HomeData['rounds'], t: T): Item[] {
  return (rounds?.rounds ?? [])
    .flatMap((r) => ROUND_KINDS.map((kind) => ({ r, kind })))
    .filter(({ r, kind }) => !mySessionOf(r, kind)?.finished)
    .slice(0, MOST_ROUNDS)
    .map(({ r, kind }) => ({
      key: `${r.id}-${kind}`,
      icon: CalendarDays,
      title: roundKindName(kind, t),
      meta: roundWindow(r, kind, t),
      href: `/study/rounds/${r.id}/${kind}`,
    }));
}

const ENDED_BADLY = {
  failed: 'xr.gaps6.import.failed',
  partial: 'xr.gaps6.import.partial',
} as const;

/** Imports that failed or ended in part: never said as a success (FR-22-003). */
function endedItems(recent: HomeData['recent'], t: T): Item[] {
  return (recent?.imports ?? []).flatMap((i) => {
    const outcome = importOutcome(i.stage);
    if (outcome !== 'failed' && outcome !== 'partial') return [];
    const title = t(ENDED_BADLY[outcome]);
    const meta = <bdi>{i.fileName}</bdi>;
    return [{ key: i.id, icon: TriangleExclamationPoint, title, meta, href: `/imports/${i.id}` }];
  });
}

/** How many questions are held for review, and how many imports are still running. */
function importItems({ imports, recent }: HomeData, speaker: Speaker): Item[] {
  const { t } = speaker;
  const jobs = imports?.imports ?? [];
  const ended = jobs.filter(isFinished);
  const held = ended.reduce((n, job) => n + jobCounts(job).held, 0);
  const running = jobs.length - ended.length;
  const items: Item[] = [];
  if (held > 0)
    items.push({
      key: 'held',
      icon: TriangleExclamationPoint,
      title: fill(t('xr.home.held'), { n: questionCount(speaker, held) }),
      href: '/imports/quality',
    });
  if (running > 0)
    items.push({
      key: 'running',
      icon: FileUp,
      title: fill(t('xr.home.running'), { n: running }),
      href: '/imports',
    });
  return [...items, ...endedItems(recent, t)];
}

function attentionItems(data: HomeData, speaker: Speaker): Item[] {
  const { t } = speaker;
  const pending = (data.invites?.received ?? []).filter((i) => i.status === 'pending').length;
  const invite: Item[] = pending
    ? [
        {
          key: 'invites',
          icon: Mail,
          title: t('xr.home.invites'),
          href: '/study/invites',
          aside: <Badge tone="accent">{pending}</Badge>,
        },
      ]
    : [];
  return [...roundItems(data.rounds, t), ...invite, ...importItems(data, speaker)];
}

/** Rounds to take, invitations waiting, and imports that failed, ended in part or hold questions. */
export function AttentionSection({ data }: { data: HomeData }) {
  const speaker = useI18n();
  return <RowsSection title={speaker.t('xr.home.needs')} items={attentionItems(data, speaker)} />;
}

/** The last few finished sessions, each opening its summary. */
export function RecentSection({ history }: { history: HomeData['history'] }) {
  const { t } = useI18n();
  const { day } = useDates();
  const percent = usePercent();
  const navigate = useNavigate();
  const done = (history?.sessions ?? []).filter((s) => s.status === 'finished').slice(0, 3);
  if (done.length === 0) return null;
  const all = (
    <Button
      size="compact"
      variant="quiet"
      onClick={() => void navigate('/study/history?tab=history')}
    >
      {t('xr.home.all')}
    </Button>
  );
  return (
    <PageSection title={t('xr.home.recent')} actions={all}>
      <Rows label={t('xr.home.recent')}>
        {done.map((s) => (
          <Row
            key={s.id}
            icon={Target}
            title={<bdi>{sessionTitle(t, s)}</bdi>}
            meta={day(s.createdAt)}
            aside={<span className="x-tnum">{percent(s.score.percent)}</span>}
            href={`/study/sessions/${s.id}/summary`}
          />
        ))}
      </Rows>
    </PageSection>
  );
}
