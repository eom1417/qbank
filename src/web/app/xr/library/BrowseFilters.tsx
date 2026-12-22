import type { BankResponse } from '../../../../contracts/library.js';
import type { BrowseFilter, Mark } from '../../../capabilities/library/xr/browse-model.js';
import { FocusFields } from '../../../capabilities/study/xr/BuilderFocus.js';
import { BookChips, DroppedNote } from '../../../capabilities/study/xr/BuilderSource.js';
import type { Choices } from '../../../capabilities/study/xr/builder-model.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { SearchField } from '../../../design-system/components/xr/core/Fields.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import {
  chooseClassification,
  chosenClassification,
  classificationsOf,
} from './classification-choice.js';

type T = ReturnType<typeof useI18n>['t'];

interface Props {
  filter: BrowseFilter;
  onFilter(next: BrowseFilter): void;
  /** The study scope's place filters: books, edition years, systems, categories, topics. */
  choices: Choices;
  banks: readonly BankResponse[];
  /** Hide the bank picker when the browser is scoped to one bank. */
  fixedBank: boolean;
  /** A library shared with the reader (M43): only ready questions, so no status to pick. */
  shared?: boolean | undefined;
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

/** One classification of any level; several are picked under "More filters". */
function ClassificationSelect({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  const options = [
    { value: '', label: t('xr.qb.anyClassification') },
    ...classificationsOf(choices).map((c) => ({ value: c.id, label: c.name })),
  ];
  return (
    <SelectField
      label={t('xr.qb.classification')}
      value={chosenClassification(choices)}
      options={options}
      onChange={(id) => chooseClassification(choices, id)}
    />
  );
}

function Selects({ filter, onFilter, choices, banks, fixedBank, shared }: Props) {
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
      <ClassificationSelect choices={choices} />
      {!shared && (
        <SelectField
          label={t('xr.qb.status')}
          value={filter.status}
          options={options.statuses}
          onChange={(status) => set({ status })}
        />
      )}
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
      <details>
        <summary className="x-field-label">{t('xr.qb.more')}</summary>
        <div className="x-form">
          <BookChips choices={props.choices} />
          <FocusFields choices={props.choices} />
        </div>
      </details>
      <DroppedNote choices={props.choices} />
    </div>
  );
}
