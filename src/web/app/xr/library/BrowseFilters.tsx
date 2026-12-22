import type { BankResponse } from '../../../../contracts/library.js';
import type { BrowseFilter, Mark } from '../../../capabilities/library/xr/browse-model.js';
import { FocusFields } from '../../../capabilities/study/xr/BuilderFocus.js';
import { BookChips } from '../../../capabilities/study/xr/BuilderSource.js';
import type { Choices } from '../../../capabilities/study/xr/builder-model.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { SearchField } from '../../../design-system/components/xr/core/Fields.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

type T = ReturnType<typeof useI18n>['t'];

interface Props {
  filter: BrowseFilter;
  onFilter(next: BrowseFilter): void;
  /** The study scope's place filters: books, edition years, systems, categories, topics. */
  choices: Choices;
  banks: readonly BankResponse[];
  /** Hide the bank picker when the browser is scoped to one bank. */
  fixedBank: boolean;
}

function optionsFor(t: T, banks: readonly BankResponse[]) {
  return {
    banks: [
      { value: '', label: t('xr.qb.allBanks') },
      ...banks.map((b) => ({ value: b.id, label: b.name })),
    ],
    statuses: (['any', 'ready', 'held', 'excluded'] as const).map((value) => ({
      value,
      label: t(value === 'any' ? 'xr.qb.anyStatus' : `xr.qb.${value}`),
    })),
    history: (['any', 'incorrect', 'never', 'due'] as const).map((value) => ({
      value,
      label: t(value === 'any' ? 'xr.qb.anyHistory' : `xr.qb.${value}`),
    })),
    sorts: (['book', 'printed', 'status', 'last'] as const).map((value) => ({
      value,
      label: t(`xr.qb.sort.${value}`),
    })),
  };
}

function Selects({ filter, onFilter, banks, fixedBank }: Props) {
  const { t } = useI18n();
  const set = (patch: Partial<BrowseFilter>) => onFilter({ ...filter, ...patch });
  const options = optionsFor(t, banks);
  return (
    <div className="x-filter-row">
      {!fixedBank && (
        <SelectField
          label={t('xr.lib.bank')}
          value={filter.bankId}
          options={options.banks}
          onChange={(bankId) => set({ bankId })}
        />
      )}
      <SelectField
        label={t('xr.qb.status')}
        value={filter.status}
        options={options.statuses}
        onChange={(status) => set({ status })}
      />
      <SelectField
        label={t('xr.qb.history')}
        value={filter.history}
        options={options.history}
        onChange={(history) => set({ history })}
      />
      <SelectField
        label={t('xr.qb.sortBy')}
        value={filter.sort}
        options={options.sorts}
        onChange={(sort) => set({ sort })}
      />
    </div>
  );
}

/** "Only unclassified" from a link stays visible even when the scope's count says none. */
function UntaggedKept({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  if (!choices.untaggedOnly || choices.tags.untagged > 0) return null;
  return (
    <Checkbox
      label={fill(t('xr.build.untagged'), { n: 0 })}
      checked
      onChange={choices.setUntaggedOnly}
    />
  );
}

/** Search and filters in one band above the results; every filter applies at once. */
export function BrowseFilters(props: Props) {
  const { t } = useI18n();
  const { filter, onFilter } = props;
  const marks = (['flag', 'fav', 'note'] as const).map((value) => ({
    value,
    label: t(`xr.qb.${value}`),
  }));
  return (
    <div className="x-filters">
      <SearchField
        label={t('xr.qb.search')}
        placeholder={t('xr.qb.searchHint')}
        value={filter.text}
        onChange={(text) => onFilter({ ...filter, text })}
      />
      <Selects {...props} />
      <Chips<Mark>
        label={t('xr.qb.marks')}
        options={marks}
        selected={filter.marks}
        onChange={(next) => onFilter({ ...filter, marks: next })}
      />
      <BookChips choices={props.choices} />
      <FocusFields choices={props.choices} />
      <UntaggedKept choices={props.choices} />
    </div>
  );
}
