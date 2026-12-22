import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Badge, ProgressBar } from '../../../design-system/components/xr/core/Feedback.js';
import {
  BookOpen,
  CalendarDays,
  FileUp,
  Mail,
  Target,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import {
  PageSection,
  Row,
  Rows,
  type RowProps,
} from '../../../design-system/components/xr/shell/AppShell.js';
import { arQuestions, enQuestions } from '../../count-words.js';
import { useFormat, useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import type { Db } from '../../sim/db.js';
import { isActive, jobView } from '../../sim/import-actions.js';
import { answersOf } from '../../sim/insights.js';
import { baseId, resultOf } from '../../sim/sessions.js';
import { useJobClock } from '../../sim/use-jobs.js';
import { roundKind, roundWindow } from '../study/RoundsList.js';

const answeredItems = (items: readonly { chosen: string[] }[]) =>
  items.filter((i) => i.chosen.length > 0).length;

/** Sessions left unfinished, each opening at the question the learner left. */
export function ContinueSection({ d }: { d: Db }) {
  const l = useL();
  const open = d.sessions
    .filter((s) => !s.finished && s.kind !== 'take')
    .slice(-3)
    .reverse();
  if (open.length === 0) return null;
  return (
    <PageSection title={l('Continue', 'تابع')}>
      <Rows label={l('Sessions in progress', 'جلسات قيد التقدم')}>
        {open.map((s) => {
          const done = answeredItems(s.items);
          const meta = l(
            `Question ${s.position + 1} of ${s.questionIds.length}`,
            `السؤال ${s.position + 1} من ${s.questionIds.length}`,
          );
          return (
            <Row
              key={s.id}
              icon={BookOpen}
              title={<bdi>{s.title}</bdi>}
              meta={meta}
              href={`#/session?id=${s.id}`}
              aside={
                <ProgressBar
                  value={done}
                  max={s.questionIds.length}
                  label={l(`${done} answered`, `${done} مُجابة`)}
                  size="thin"
                />
              }
            />
          );
        })}
      </Rows>
    </PageSection>
  );
}

/** This week against the learner's own target (unique questions answered). */
export function GoalSection({ d }: { d: Db }) {
  const l = useL();
  const answered = answersOf(d, 7, null).filter((a) => a.outcome !== 'unanswered');
  const week = new Set(answered.map((a) => baseId(a.questionId))).size;
  const target = d.goal.target;
  const edit = (
    <a href="#/settings?section=goals">
      {target ? l('Change goal', 'غيّر الهدف') : l('Set a goal', 'حدّد هدفًا')}
    </a>
  );
  return (
    <PageSection title={l('This week', 'هذا الأسبوع')} actions={edit}>
      {target ? (
        <div className="proto-form">
          <p className="proto-rail-count x-tnum">
            {l(`${week} of ${enQuestions(target)}`, `${week} من ${arQuestions(target)}`)}
          </p>
          <ProgressBar
            value={Math.min(week, target)}
            max={target}
            label={l('Weekly goal', 'الهدف الأسبوعي')}
          />
        </div>
      ) : (
        <p className="proto-hint">
          {l(
            `${enQuestions(week)} answered in the last 7 days. No weekly goal set.`,
            `${arQuestions(week)} في آخر 7 أيام. لا هدف أسبوعي.`,
          )}
        </p>
      )}
    </PageSection>
  );
}

type Item = RowProps & { key: string };

/** Held questions and running imports: the owner's part of "Needs you". */
function importItems(d: Db, now: number, l: L): Item[] {
  if (d.role !== 'owner') return [];
  const running = d.jobs.map((j) => jobView(j, now)).filter(isActive).length;
  const held = d.held.filter((h) => h.status === 'held').length;
  const items: Item[] = [];
  if (held > 0)
    items.push({
      key: 'held',
      icon: TriangleExclamationPoint,
      title: l(`${enQuestions(held)} held for review`, `${arQuestions(held)} بانتظار المراجعة`),
      href: '#/imports/quality',
    });
  if (running > 0)
    items.push({
      key: 'running',
      icon: FileUp,
      title: l(`Imports in progress: ${running}`, `استيرادات قيد التنفيذ: ${running}`),
      href: '#/imports',
    });
  return items;
}

function attentionItems(d: Db, now: number, l: L): Item[] {
  const rounds: Item[] = d.rounds
    .filter((r) => r.closesInDays >= 0)
    .slice(0, 2)
    .map((r) => ({
      key: r.id,
      icon: CalendarDays,
      title: roundKind(r, l),
      meta: roundWindow(r, l),
      href: `#/round?id=${r.id}`,
    }));
  const invites = d.incoming.filter((i) => i.status === 'new').length;
  const invite: Item[] = invites
    ? [
        {
          key: 'invites',
          icon: Mail,
          title: l('Invitations waiting', 'دعوات بانتظارك'),
          href: '#/study?tab=invitations',
          aside: <Badge tone="accent">{invites}</Badge>,
        },
      ]
    : [];
  return [...rounds, ...invite, ...importItems(d, now, l)];
}

/** Shared rounds, invitations waiting for an answer, and imports that need the owner. */
export function AttentionSection({ d }: { d: Db }) {
  const l = useL();
  const now = useJobClock(5000);
  const items = attentionItems(d, now, l);
  if (items.length === 0) return null;
  return (
    <PageSection title={l('Needs you', 'بانتظارك')}>
      <Rows label={l('Needs you', 'بانتظارك')}>
        {items.map(({ key, ...row }) => (
          <Row key={key} {...row} />
        ))}
      </Rows>
    </PageSection>
  );
}

/** The last few results, each opening its review. */
export function RecentSection({ d }: { d: Db }) {
  const l = useL();
  const f = useFormat();
  const done = d.sessions
    .filter((s) => s.finished && s.kind !== 'take')
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
    .slice(0, 3);
  if (done.length === 0) return null;
  const all = (
    <Button size="compact" variant="quiet" onClick={() => go('#/study?tab=history')}>
      {l('All results', 'كل النتائج')}
    </Button>
  );
  return (
    <PageSection title={l('Recent results', 'أحدث النتائج')} actions={all}>
      <Rows label={l('Recent results', 'أحدث النتائج')}>
        {done.map((s) => (
          <Row
            key={s.id}
            icon={Target}
            title={<bdi>{s.title}</bdi>}
            meta={f.date(s.finishedAt ?? s.startedAt)}
            aside={<span className="x-tnum">{f.percent(resultOf(s).score)}</span>}
            href={`#/results?id=${s.id}`}
          />
        ))}
      </Rows>
    </PageSection>
  );
}
