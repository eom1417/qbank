import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { SearchField } from '../../../design-system/components/xr/core/Fields.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { useL, type L } from '../../l10n.js';
import { useDb, type Db } from '../../sim/db.js';
import type { BrowseFilter } from '../../sim/browse.js';
import { studyBanks } from '../../sim/pool.js';

interface Props {
  filter: BrowseFilter;
  onFilter(next: BrowseFilter): void;
  /** Hide the bank picker when the browser is scoped to one bank. */
  fixedBank: boolean;
}

function optionsFor(l: L, d: Db) {
  const banks = [
    { value: '', label: l('All banks', 'كل البنوك') },
    ...studyBanks(d).map((b) => ({ value: b.id, label: b.name })),
  ];
  const systems = [
    { value: '', label: l('Any classification', 'أي تصنيف') },
    ...d.tags.map((t) => ({ value: t.id, label: t.name })),
  ];
  const statuses = [
    { value: 'any' as const, label: l('Any status', 'أي حالة') },
    { value: 'ready' as const, label: l('Ready', 'جاهزة') },
    { value: 'held' as const, label: l('Held', 'معلقة') },
    { value: 'excluded' as const, label: l('Excluded', 'مستبعدة') },
  ];
  const history = [
    { value: 'any' as const, label: l('Any history', 'أي سجل') },
    { value: 'incorrect' as const, label: l('Last answer wrong', 'آخر إجابة خاطئة') },
    { value: 'unanswered' as const, label: l('Left unanswered', 'تُركت دون إجابة') },
    { value: 'never' as const, label: l('Never studied', 'لم تُدرس') },
  ];
  const marks = [
    { value: 'flag' as const, label: l('Flagged', 'معلَّمة') },
    { value: 'fav' as const, label: l('Favourite', 'مفضلة') },
    { value: 'note' as const, label: l('Has a note', 'لها ملاحظة') },
  ];
  const sorts = [
    { value: 'book' as const, label: l('Book', 'الكتاب') },
    { value: 'printed' as const, label: l('Printed number', 'الرقم المطبوع') },
    { value: 'status' as const, label: l('Status', 'الحالة') },
    { value: 'last' as const, label: l('Weakest first', 'الأضعف أولًا') },
  ];
  return { banks, systems, statuses, history, marks, sorts };
}

interface SortProps {
  filter: BrowseFilter;
  options: { value: BrowseFilter['sort']; label: string }[];
  onSort(next: BrowseFilter['sort']): void;
}

function Sort({ filter, options, onSort }: SortProps) {
  const l = useL();
  return (
    <SelectField
      label={l('Sort by', 'الترتيب حسب')}
      value={filter.sort}
      options={options}
      onChange={(v) => onSort(v)}
    />
  );
}

function Selects({ filter, onFilter, fixedBank }: Props) {
  const l = useL();
  const d = useDb();
  const set = (patch: Partial<BrowseFilter>) => onFilter({ ...filter, ...patch });
  const { banks, systems, statuses, history, sorts } = optionsFor(l, d);
  const owner = d.role === 'owner';
  return (
    <div className="proto-filter-row">
      {!fixedBank && (
        <SelectField
          label={l('Bank', 'البنك')}
          value={filter.bankId}
          options={banks}
          onChange={(bankId) => set({ bankId })}
        />
      )}
      <SelectField
        label={l('Classification', 'التصنيف')}
        value={filter.system}
        options={systems}
        onChange={(system) => set({ system })}
      />
      {owner && (
        <SelectField
          label={l('Status', 'الحالة')}
          value={filter.status}
          options={statuses}
          onChange={(status) => set({ status })}
        />
      )}
      <SelectField
        label={l('History', 'السجل')}
        value={filter.history}
        options={history}
        onChange={(next) => set({ history: next })}
      />
      <Sort filter={filter} options={sorts} onSort={(sort) => set({ sort })} />
    </div>
  );
}

/** Search and filters in one band above the results; every filter applies at once. */
export function BrowseFilters(props: Props) {
  const l = useL();
  const d = useDb();
  const { filter, onFilter } = props;
  const { marks } = optionsFor(l, d);
  return (
    <div className="proto-filters">
      <SearchField
        label={l('Search questions', 'ابحث في الأسئلة')}
        placeholder={l('Words from the question or its number', 'كلمات من السؤال أو رقمه')}
        value={filter.text}
        onChange={(text) => onFilter({ ...filter, text })}
      />
      <Selects {...props} />
      <Chips
        label={l('My marks', 'علاماتي')}
        options={marks}
        selected={filter.marks}
        onChange={(next) => onFilter({ ...filter, marks: next })}
      />
    </div>
  );
}
