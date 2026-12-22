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
  Mail,
  Target,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import type { MessageKey } from '../../../platform/i18n/catalog-en.js';
import { importOutcome } from '../../../capabilities/help/import-outcome.js';
import { sessionTitle } from '../../../capabilities/study/xr/session-title.js';
import type { HomeData } from './home-data.js';

type Item = RowProps & { key: string };
type T = (key: MessageKey) => string;

/** Rounds whose weekly review or monthly assessment the learner has not finished (M45–M46). */
function roundItems(rounds: HomeData['rounds'], t: T): Item[] {
  return (rounds?.rounds ?? []).flatMap((r) => {
    const open = (s: { finished: boolean } | null) => !s?.finished;
    const items: Item[] = [];
    if (r.weeklySize > 0 && open(r.weekly))
      items.push({ key: `${r.id}w`, title: t('xr.home.round.weekly'), meta: r.name });
    if (r.monthlySize > 0 && open(r.monthly))
      items.push({ key: `${r.id}m`, title: t('xr.home.round.monthly'), meta: r.name });
    return items.map((i) => ({ ...i, icon: CalendarDays, href: '/study/rounds' }));
  });
}

/** What an ended import's row says: never success when it was partial or failed (FR-22-003). */
function importTitle(i: { stage: string; needsReview: number }, t: T): string | null {
  const outcome = importOutcome(i.stage);
  if (outcome === 'failed') return t('xr.gaps6.import.failed');
  const held = fill(t('xr.home.held'), { n: i.needsReview });
  if (outcome === 'partial')
    return i.needsReview > 0
      ? `${t('xr.gaps6.import.partial')} · ${held}`
      : t('xr.gaps6.import.partial');
  return i.needsReview > 0 ? held : null;
}

/** Imports that ended badly or hold questions for review, each opening its report. */
function importItems(imports: HomeData['imports'], t: T): Item[] {
  return (imports?.imports ?? []).flatMap((i) => {
    const title = importTitle(i, t);
    if (title === null) return [];
    const meta = <bdi>{i.fileName}</bdi>;
    return [{ key: i.id, icon: TriangleExclamationPoint, title, meta, href: `/imports/${i.id}` }];
  });
}

function attentionItems(data: HomeData, t: T): Item[] {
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
  return [...roundItems(data.rounds, t), ...invite, ...importItems(data.imports, t)];
}

/** Rounds to take, invitations waiting, and imports that failed, ended in part or hold questions. */
export function AttentionSection({ data }: { data: HomeData }) {
  const { t } = useI18n();
  return <RowsSection title={t('xr.home.needs')} items={attentionItems(data, t)} />;
}

/** The last few finished sessions, each opening its summary. */
export function RecentSection({ history }: { history: HomeData['history'] }) {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const done = (history?.sessions ?? []).filter((s) => s.status === 'finished').slice(0, 3);
  if (done.length === 0) return null;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const all = (
    <Button size="compact" variant="quiet" onClick={() => void navigate('/analytics')}>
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
            title={sessionTitle(t, s.mode, s.kind)}
            meta={date.format(new Date(s.createdAt))}
            aside={<span className="x-tnum">{s.score.percent ?? '—'}%</span>}
            href={`/study/sessions/${s.id}/summary`}
          />
        ))}
      </Rows>
    </PageSection>
  );
}
