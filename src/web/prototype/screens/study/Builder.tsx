import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Info, Play } from '../../../design-system/components/xr/core/icons.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import type { Mode } from '../../../design-system/components/xr/study/model.js';
import { arQuestions, enQuestions } from '../../count-words.js';
import { useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { startSession } from '../../sim/actions.js';
import { useDb, type Db } from '../../sim/db.js';
import type { TagLevel } from '../../sim/data-library.js';
import {
  ALL_PICKS,
  DEFAULT_SHARES,
  mixIds,
  pool,
  tagsIn,
  yearsIn,
  type Picks,
} from '../../sim/pool.js';
import { SECONDS_PER_QUESTION, type Timing } from '../../sim/rules.js';
import {
  EmptyPool,
  FocusStep,
  KindStep,
  RemovedPicks,
  SourceStep,
  TOPICS,
} from './BuilderSteps.js';
import { MixShares, sharesTotal } from './MixShares.js';

const COUNTS = ['10', '14', '20', '40'] as const;
/** Keeps only picks that still have questions after an upstream change; names the rest. */
function reconcile(d: Db, next: Picks) {
  const years = yearsIn(d, next.bankIds);
  const p = pool(d, next);
  const tagIds = (ids: string[], levels: readonly TagLevel[]) =>
    tagsIn(d, ids, levels).map((x) => x.tag.id);
  const systems = tagIds(p.inYears, ['system']);
  const picks = {
    ...next,
    years: next.years.filter((y) => years.includes(y)),
    systems: next.systems.filter((s) => systems.includes(s)),
  };
  const topics = tagIds(pool(d, picks).inSystems, TOPICS);
  const lost = [
    ...next.systems.filter((s) => !systems.includes(s)),
    ...next.topics.filter((t) => !topics.includes(t)),
  ];
  const names = lost.map((id) => d.tags.find((t) => t.id === id)?.name ?? id);
  const lostYears = next.years.filter((y) => !years.includes(y)).map(String);
  return {
    picks: { ...picks, topics: next.topics.filter((t) => topics.includes(t)) },
    removed: [...lostYears, ...names],
  };
}

function culpritOf(p: ReturnType<typeof pool>, l: L): [string, keyof Picks] | null {
  if (p.final.length > 0) return null;
  if (p.inYears.length === 0) return [l('book edition', 'إصدار الكتاب'), 'years'];
  if (p.inSystems.length === 0) return [l('system', 'الجهاز'), 'systems'];
  if (p.inTopics.length === 0) return [l('category', 'الفئة'), 'topics'];
  return [l('question type', 'نوع السؤال'), 'kind'];
}

function rulesLine(mode: Mode, timing: Timing, n: number, l: L) {
  if (mode === 'tutor')
    return l(
      'Answer, then see if you were right and read the explanation.',
      'أجب ثم اعرف صحة إجابتك واقرأ الشرح.',
    );
  if (timing === 'total')
    return l(
      `Results after you finish · ${Math.round((n * SECONDS_PER_QUESTION) / 60)} min in total.`,
      `النتائج بعد الإنهاء · ${Math.round((n * SECONDS_PER_QUESTION) / 60)} دقيقة إجمالًا.`,
    );
  if (timing === 'per_question')
    return l(
      `${SECONDS_PER_QUESTION} s per question, forward only: you can't go back.`,
      `${SECONDS_PER_QUESTION} ثانية لكل سؤال، للأمام فقط: لا رجوع.`,
    );
  return l('Results after you finish · no time limit.', 'النتائج بعد الإنهاء · دون حد زمني.');
}

interface Summary {
  mode: Mode;
  timing: Timing;
  available: number;
  count: number;
  blocked: boolean;
  onStart(): void;
}

/** The sticky rail (a bottom bar on phones): live pool size, rules and Start. */
function SummaryRail({ mode, timing, available, count, blocked, onStart }: Summary) {
  const l = useL();
  const n = Math.min(count, available);
  const label =
    mode === 'tutor'
      ? l(`Start Tutor session (${n})`, `ابدأ جلسة تعليمية (${n})`)
      : l(`Start exam (${n})`, `ابدأ الاختبار (${n})`);
  return (
    <aside className="proto-rail" aria-label={l('Summary', 'الملخص')}>
      <p className="proto-rail-count x-tnum" role="status">
        {l(`Available: ${enQuestions(available)}`, `المتاح: ${arQuestions(available)}`)}
      </p>
      {count > available && available > 0 && (
        <p className="proto-hint">
          {l(
            `Only ${available} available, so the session will have ${available}.`,
            `المتاح ${available} فقط، فستضم الجلسة ${available}.`,
          )}
        </p>
      )}
      <p className="proto-hint">{rulesLine(mode, timing, n, l)}</p>
      <Button variant="primary" icon={Play} disabled={available === 0 || blocked} onClick={onStart}>
        {label}
      </Button>
    </aside>
  );
}

type Shape = { mode: Mode; timing: Timing; count: string };

function ExamTiming({ timing, set }: { timing: Timing; set(change: Partial<Shape>): void }) {
  const l = useL();
  const timings = [
    { value: 'none' as const, label: l('No limit', 'دون حد') },
    { value: 'total' as const, label: l('Total time', 'وقت إجمالي') },
    { value: 'per_question' as const, label: l('Per question', 'لكل سؤال') },
  ];
  return (
    <>
      <Segmented
        label={l('Timing', 'التوقيت')}
        value={timing}
        segments={timings}
        onChange={(next) => set({ timing: next })}
      />
      {timing === 'per_question' && (
        <Callout icon={Info}>
          {l(
            'Per-question timing moves forward only. Questions you leave are locked.',
            'التوقيت لكل سؤال يتقدم فقط. الأسئلة التي تتركها تُقفل.',
          )}
        </Callout>
      )}
    </>
  );
}

function ModeAndLength(props: Shape & { set(change: Partial<Shape>): void }) {
  const l = useL();
  const modes = [
    { value: 'tutor' as const, label: l('Tutor', 'تعليمي') },
    { value: 'exam' as const, label: l('Exam', 'اختبار') },
  ];
  return (
    <PageSection title={l('Mode and length', 'النمط والطول')}>
      <div className="proto-form">
        <Segmented
          label={l('Mode', 'النمط')}
          value={props.mode}
          segments={modes}
          onChange={(mode) => props.set({ mode })}
        />
        {props.mode === 'exam' && <ExamTiming timing={props.timing} set={props.set} />}
        <span className="x-field-label">{l('Number of questions', 'عدد الأسئلة')}</span>
        <Segmented
          label={l('Number of questions', 'عدد الأسئلة')}
          value={props.count}
          segments={COUNTS.map((c) => ({ value: c, label: c }))}
          onChange={(count) => props.set({ count })}
        />
      </div>
    </PageSection>
  );
}

/** Builder state: the picks (reconciled on every change) and starting the session. */
function useBuilder() {
  const l = useL();
  const d = useDb();
  const [shape, setShape] = useState<Shape>({ mode: 'tutor', timing: 'total', count: '14' });
  const [picks, setPicks] = useState<Picks>(ALL_PICKS);
  const [shares, setShares] = useState(DEFAULT_SHARES);
  const [removed, setRemoved] = useState<string[]>([]);
  const p = pool(d, picks);
  const onPicks = (next: Picks) => {
    const fixed = reconcile(d, next);
    setPicks(fixed.picks);
    setRemoved(fixed.removed);
  };
  const timing: Timing = shape.mode === 'tutor' ? 'none' : shape.timing;
  const mixing = picks.kind === 'mix';
  const blocked = mixing && sharesTotal(shares) !== 100;
  const start = () => {
    const count = Number(shape.count);
    const ids = mixing ? mixIds(d, p.final, count, shares) : p.final.slice(0, count);
    const tutor = shape.mode === 'tutor';
    const title = l(
      `${tutor ? 'Tutor' : 'Exam'} · ${enQuestions(ids.length)}`,
      `${tutor ? 'تعليمي' : 'اختبار'} · ${arQuestions(ids.length)}`,
    );
    const config = { mode: shape.mode, timing, count: ids.length };
    go(`#/session?id=${startSession({ kind: 'study', title, config, questionIds: ids })}`);
  };
  const set = (change: Partial<Shape>) => setShape((s) => ({ ...s, ...change }));
  const mix = { shares, setShares, mixing, blocked };
  const culprit = culpritOf(p, l);
  return { shape, set, picks, onPicks, removed, p, timing, start, culprit, ...mix };
}

/** Study builder (S-10): honest pool size at every step; no silent widening (DEC-46). */
export function Builder() {
  const l = useL();
  const b = useBuilder();
  const clear = (key: keyof Picks) => b.onPicks({ ...b.picks, [key]: ALL_PICKS[key] });
  return (
    <>
      <PageHeader
        title={l('New session', 'جلسة جديدة')}
        description={l(
          'Pick what to study. The count updates as you choose.',
          'اختر ما تدرسه. يتحدث العدد مع كل اختيار.',
        )}
      />
      <div className="proto-split">
        <div>
          <ModeAndLength {...b.shape} set={b.set} />
          <SourceStep picks={b.picks} onPicks={b.onPicks} />
          <RemovedPicks names={b.removed} />
          <FocusStep picks={b.picks} onPicks={b.onPicks} />
          <KindStep picks={b.picks} onPicks={b.onPicks} />
          {b.mixing && <MixShares shares={b.shares} onShares={b.setShares} />}
          {b.culprit && (
            <EmptyPool culprit={b.culprit[0]} onClear={() => clear(b.culprit?.[1] ?? 'kind')} />
          )}
        </div>
        <SummaryRail
          mode={b.shape.mode}
          timing={b.timing}
          available={b.p.final.length}
          count={Number(b.shape.count)}
          blocked={b.blocked}
          onStart={b.start}
        />
      </div>
    </>
  );
}
