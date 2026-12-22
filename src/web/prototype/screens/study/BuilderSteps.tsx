import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Info, TriangleExclamationPoint } from '../../../design-system/components/xr/core/icons.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import type { TagLevel } from '../../sim/data-library.js';
import { useDb } from '../../sim/db.js';
import { pool, studyBanks, tagsIn, yearsIn, type Kind, type Picks } from '../../sim/pool.js';

interface StepProps {
  picks: Picks;
  onPicks(next: Picks): void;
}

const toggle = <T,>(list: readonly T[], value: T) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/** 2 · Source: banks, then the edition years of their books (two separate dimensions, D8). */
export function SourceStep({ picks, onPicks }: StepProps) {
  const l = useL();
  const d = useDb();
  const years = yearsIn(d, picks.bankIds).map((y) => ({ value: y, label: String(y) }));
  return (
    <PageSection title={l('Source', 'المصدر')}>
      <div className="proto-form">
        {studyBanks(d).map((b) => (
          <Checkbox
            key={b.id}
            label={<bdi>{b.name}</bdi>}
            hint={b.sharedBy ? l(`Shared by ${b.sharedBy}`, `مشارك من ${b.sharedBy}`) : undefined}
            checked={picks.bankIds.includes(b.id)}
            onChange={() => onPicks({ ...picks, bankIds: toggle(picks.bankIds, b.id) })}
          />
        ))}
        <p className="proto-hint">
          {l('No bank ticked means all of them.', 'عدم تحديد بنك يعني جميعها.')}
        </p>
        <span className="x-field-label">{l('Book edition', 'إصدار الكتاب')}</span>
        <Chips
          label={l('Book edition', 'إصدار الكتاب')}
          options={years}
          selected={picks.years}
          onChange={(next) => onPicks({ ...picks, years: next })}
        />
      </div>
    </PageSection>
  );
}

export const TOPICS: readonly TagLevel[] = ['category', 'subtopic'];

/** 3 · Focus: systems, then the categories inside them, with how many questions each has. */
export function FocusStep({ picks, onPicks }: StepProps) {
  const l = useL();
  const d = useDb();
  const p = pool(d, picks);
  const chips = (ids: string[], levels: readonly TagLevel[]) =>
    tagsIn(d, ids, levels).map((x) => ({ value: x.tag.id, label: x.tag.name, count: x.count }));
  return (
    <PageSection title={l('Focus', 'التركيز')}>
      <div className="proto-form">
        <span className="x-field-label">{l('Systems', 'الأجهزة')}</span>
        <Chips
          label={l('Systems', 'الأجهزة')}
          options={chips(p.inYears, ['system'])}
          selected={picks.systems}
          onChange={(systems) => onPicks({ ...picks, systems })}
        />
        <span className="x-field-label">{l('Categories and subtopics', 'الفئات والمواضيع')}</span>
        <Chips
          label={l('Categories and subtopics', 'الفئات والمواضيع')}
          options={chips(p.inSystems, TOPICS)}
          selected={picks.topics}
          onChange={(topics) => onPicks({ ...picks, topics })}
        />
        <p className="proto-hint">
          {l('None picked means all of them.', 'عدم الاختيار يعني الكل.')}
        </p>
      </div>
    </PageSection>
  );
}

/** 4 · Questions: which of them (new, incorrect, flagged…). */
export function KindStep({ picks, onPicks }: StepProps) {
  const l = useL();
  const kinds: { value: Kind; label: string }[] = [
    { value: 'all', label: l('All', 'الكل') },
    { value: 'new', label: l('New', 'جديدة') },
    { value: 'incorrect', label: l('Incorrect', 'الخاطئة') },
    { value: 'due', label: l('Due today', 'مستحقة اليوم') },
    { value: 'flagged', label: l('Flagged', 'المعلَّمة') },
    { value: 'favourites', label: l('Favourites', 'المفضلة') },
    { value: 'unanswered', label: l('Unanswered', 'غير المجابة') },
    { value: 'mix', label: l('Smart Mix', 'مزيج ذكي') },
  ];
  return (
    <PageSection title={l('Questions', 'الأسئلة')}>
      <div className="proto-form">
        <Segmented
          label={l('Questions', 'الأسئلة')}
          value={picks.kind}
          segments={kinds}
          onChange={(kind) => onPicks({ ...picks, kind })}
        />
      </div>
    </PageSection>
  );
}

/** Picks removed because a narrower choice upstream left them empty (FLT-03). */
export function RemovedPicks({ names }: { names: string[] }) {
  const l = useL();
  if (names.length === 0) return null;
  return (
    <Callout icon={Info}>
      {l('Removed: ', 'أُزيل: ')}
      {names.join(', ')}
      {l(' — not in the selected books.', ' — غير موجود في الكتب المختارة.')}
    </Callout>
  );
}

/** Which filter emptied the pool, with a way to remove just that one. */
export function EmptyPool({ culprit, onClear }: { culprit: string; onClear(): void }) {
  const l = useL();
  return (
    <Callout icon={TriangleExclamationPoint} tone="warning">
      <p className="proto-callout-line">
        {l(
          `No questions match. The ${culprit} filter left none.`,
          `لا أسئلة مطابقة. مرشح ${culprit} لم يترك شيئًا.`,
        )}
      </p>
      <Button size="compact" onClick={onClear}>
        {l('Remove this filter', 'أزل هذا المرشح')}
      </Button>
    </Callout>
  );
}
