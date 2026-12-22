import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import {
  PageSection,
  Row,
  Rows,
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
import { sessionTitle, type HomeData } from './home-data.js';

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
  const held: Item[] = (data.imports?.imports ?? [])
    .filter((i) => i.needsReview > 0)
    .map((i) => ({
      key: i.id,
      icon: TriangleExclamationPoint,
      title: fill(t('xr.home.held'), { n: i.needsReview }),
      meta: <bdi>{i.fileName}</bdi>,
      href: `/imports/${i.id}`,
    }));
  return [...roundItems(data.rounds, t), ...invite, ...held];
}

/** Rounds to take, invitations waiting for an answer, and imports with held questions. */
export function AttentionSection({ data }: { data: HomeData }) {
  const { t } = useI18n();
  const items = attentionItems(data, t);
  if (items.length === 0) return null;
  return (
    <PageSection title={t('xr.home.needs')}>
      <Rows label={t('xr.home.needs')}>
        {items.map(({ key, ...row }) => (
          <Row key={key} {...row} />
        ))}
      </Rows>
    </PageSection>
  );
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
