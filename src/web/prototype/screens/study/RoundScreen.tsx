import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { Stat, Stats } from '../../../design-system/components/xr/core/Data.js';
import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Lock, Play, ShieldCheck } from '../../../design-system/components/xr/core/icons.js';
import {
  PageHeader,
  PageSection,
  Row,
  Rows,
} from '../../../design-system/components/xr/shell/AppShell.js';
import { arQuestions, enQuestions } from '../../count-words.js';
import { useFormat, useL } from '../../l10n.js';
import { go } from '../../router.js';
import { startSession } from '../../sim/actions.js';
import { change, useDb } from '../../sim/db.js';
import type { Round, RoundMember } from '../../sim/data-sharing.js';
import { resultOf } from '../../sim/sessions.js';
import { ALL_PICKS, pool } from '../../sim/pool.js';
import { StateScreen } from '../StateScreen.js';
import { roundKind, roundWindow } from './RoundsList.js';

const setRound = (id: string, patch: Partial<Round>) =>
  change((d) => ({ ...d, rounds: d.rounds.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));

function Consent({ round }: { round: Round }) {
  const l = useL();
  return (
    <PageSection title={l('What you share', 'ما تشاركه')}>
      <div className="proto-form">
        <Switch
          label={l('Share my flagged questions with the group', 'شارك أسئلتي المعلَّمة مع المجموعة')}
          hint={l(
            'Only which questions you flagged. Never your answers or notes.',
            'فقط الأسئلة التي علَّمتها، لا إجاباتك ولا ملاحظاتك.',
          )}
          checked={round.shareFlags}
          onChange={(shareFlags) => setRound(round.id, { shareFlags })}
        />
        <Switch
          label={l('Compare my result', 'قارن نتيجتي')}
          hint={l(
            'Shown side by side only with members who also agree. You can turn this off at any time.',
            'تظهر جنبًا إلى جنب فقط مع من وافق أيضًا. يمكنك الإيقاف في أي وقت.',
          )}
          checked={round.compare}
          onChange={(compare) => setRound(round.id, { compare })}
        />
      </div>
    </PageSection>
  );
}

function memberLine(m: RoundMember, mine: boolean, l: ReturnType<typeof useL>) {
  if (!m.done) return l('Not finished yet', 'لم ينهِ بعد');
  if (!mine || !m.compares || m.score === null)
    return l('Finished · result private', 'أنهى · النتيجة خاصة');
  return l(`Finished · ${m.score}% (simulated member)`, `أنهى · ${m.score}% (عضو محاكى)`);
}

function Members({ round }: { round: Round }) {
  const l = useL();
  const aside = (m: RoundMember) =>
    m.compares ? (
      <Badge tone="accent">{l('Agrees to compare', 'يوافق على المقارنة')}</Badge>
    ) : (
      <Badge icon={Lock}>{l('Private', 'خاص')}</Badge>
    );
  return (
    <PageSection title={l('Members', 'الأعضاء')}>
      {!round.compare && (
        <Callout icon={ShieldCheck}>
          {l(
            'Comparison is off. Each result is private to its owner unless both sides agree.',
            'المقارنة متوقفة. كل نتيجة خاصة بصاحبها ما لم يوافق الطرفان.',
          )}
        </Callout>
      )}
      <Rows label={l('Members', 'الأعضاء')}>
        {round.members.map((m) => (
          <Row
            key={m.name}
            title={m.name}
            meta={memberLine(m, round.compare, l)}
            aside={aside(m)}
          />
        ))}
      </Rows>
    </PageSection>
  );
}

function MyResult({ round }: { round: Round }) {
  const l = useL();
  const f = useFormat();
  const d = useDb();
  const session = d.sessions.find((s) => s.id === round.sessionId);
  const start = () => {
    const ids = pool(d, { ...ALL_PICKS, bankIds: [round.bankId] }).final.slice(0, round.count);
    const id = startSession({
      kind: 'round',
      title: roundKind(round, l),
      config: { mode: 'exam', timing: 'total', count: ids.length, minutes: round.minutes },
      questionIds: ids,
      roundId: round.id,
    });
    setRound(round.id, { sessionId: id });
    go(`#/session?id=${id}`);
  };
  if (session?.finished) {
    const r = resultOf(session);
    return (
      <PageSection title={l('Your result · private', 'نتيجتك · خاصة')}>
        <Stats label={l('Your result', 'نتيجتك')}>
          <Stat
            label={l('Score', 'الدرجة')}
            value={f.percent(r.score)}
            detail={l(`${r.correct} of ${r.total}`, `${r.correct} من ${r.total}`)}
          />
        </Stats>
        <Button onClick={() => go(`#/results?id=${session.id}`)}>
          {l('Open results', 'افتح النتائج')}
        </Button>
      </PageSection>
    );
  }
  const label = session ? l('Resume', 'استأنف') : l('Start', 'ابدأ');
  const open = () => (session ? go(`#/session?id=${session.id}`) : start());
  return (
    <div className="proto-actions">
      <Button variant="primary" icon={Play} disabled={round.opensInDays > 0} onClick={open}>
        {label}
      </Button>
    </div>
  );
}

/** A weekly review, weekly exam or monthly assessment: consent first, results private. */
export function RoundScreen({ params }: { params: URLSearchParams }) {
  const l = useL();
  const round = useDb().rounds.find((r) => r.id === params.get('id'));
  if (!round) return <StateScreen kind="not-found" />;
  const meta = l(
    `${enQuestions(round.count)} · ${round.minutes} min · exam rules`,
    `${arQuestions(round.count)} · ${round.minutes} دقيقة · قواعد الاختبار`,
  );
  return (
    <>
      <PageHeader title={roundKind(round, l)} description={`${roundWindow(round, l)} · ${meta}`} />
      <MyResult round={round} />
      <Consent round={round} />
      <Members round={round} />
    </>
  );
}
