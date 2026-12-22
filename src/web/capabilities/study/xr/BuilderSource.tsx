import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { choiceOf, type YearChoice } from '../scope-facets.js';
import { useStudyLibraries } from '../use-study-libraries.js';
import type { Choices, Setup } from './builder-model.js';

/** The learner's own library, or one they accepted an invitation to (M43). */
function useLibraryPick({ onLibrary }: { onLibrary(): void }) {
  const { t } = useI18n();
  const libs = useStudyLibraries();
  const options = [
    { value: '', label: t('xr.build.ownLibrary') },
    ...libs.shared.map((i) => ({
      value: i.id,
      label: fill(t('xr.build.libraryOf'), { name: i.ownerName }),
    })),
  ];
  const pick = (id: string) => {
    libs.setLibrary(id);
    onLibrary();
  };
  return {
    libs,
    field: libs.shared.length > 0 && (
      <SelectField
        label={t('xr.build.library')}
        value={libs.library}
        options={options}
        onChange={pick}
      />
    ),
  };
}

/** One dimension's chips with the server's counts; nothing when the server offers none. */
function CountedChips<V extends string | number>(props: {
  label: string;
  options: { value: V; label: string; count: number }[];
  selected: readonly V[];
  onChange(next: V[]): void;
}) {
  if (props.options.length === 0) return null;
  return (
    <>
      <span className="x-field-label">{props.label}</span>
      <Chips<V>
        label={props.label}
        options={props.options}
        selected={props.selected}
        onChange={props.onChange}
      />
    </>
  );
}

/**
 * Edition years, the books of the chosen years, then exam years where questions have one: each
 * offered and counted by the server from the picks above it (D8, FLT-01).
 */
export function BookChips({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  const years = choices.editionYears.map((y) => ({
    value: choiceOf(y.year),
    label: y.year === null ? t('xr.build.noYear') : String(y.year),
    count: y.questions,
  }));
  const books = choices.books.map((b) => ({ value: b.id, label: b.fileName, count: b.questions }));
  const exams = choices.examYearChoices.map((y) => ({
    value: y.year,
    label: String(y.year),
    count: y.questions,
  }));
  return (
    <>
      <CountedChips<YearChoice>
        label={t('xr.build.edition')}
        options={years}
        selected={choices.years}
        onChange={choices.setYears}
      />
      <CountedChips
        label={t('xr.build.books')}
        options={books}
        selected={choices.sourceIds}
        onChange={choices.setSourceIds}
      />
      <CountedChips
        label={t('xr.g3.examYear')}
        options={exams}
        selected={choices.examYears}
        onChange={choices.setExamYears}
      />
    </>
  );
}

/** The one-line notice of picks removed because the choices above no longer offer them. */
export function DroppedNote({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  if (choices.dropped.length === 0) return null;
  return (
    <p className="x-hint" role="status">
      {fill(t('xr.g3.dropped'), { names: choices.dropped.join(', ') })}
    </p>
  );
}

/** 2 · Source: the library, its banks, then the books and edition years in them. */
export function SourceSection({ setup }: { setup: Setup }) {
  const { t } = useI18n();
  const { libs, field } = useLibraryPick({ onLibrary: setup.clearBanks });
  return (
    <PageSection title={t('xr.build.source')}>
      <div className="x-form">
        {field}
        {libs.banks.map((b) => (
          <Checkbox
            key={b.id}
            label={<bdi>{b.name}</bdi>}
            checked={setup.bankIds.includes(b.id)}
            onChange={() => setup.toggleBank(b.id)}
          />
        ))}
        {setup.bankIds.length === 0 && <p className="x-hint">{t('xr.build.noBank')}</p>}
        <BookChips choices={setup.choices} />
        <DroppedNote choices={setup.choices} />
      </div>
    </PageSection>
  );
}
