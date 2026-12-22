import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import type { YearChoice } from '../use-scope-choices.js';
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

/** Books by name and by edition year: two separate filters (D8, M42). */
export function BookChips({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  if (choices.books.length === 0) return null;
  const books = choices.books.map((b) => ({ value: b.id, label: b.fileName }));
  const years = [...new Set(choices.books.map((b) => b.editionYear ?? ('none' as const)))];
  const yearOptions = years.map((y) => ({
    value: y,
    label: y === 'none' ? t('xr.build.noYear') : String(y),
  }));
  return (
    <>
      <span className="x-field-label">{t('xr.build.books')}</span>
      <Chips
        label={t('xr.build.books')}
        options={books}
        selected={choices.sourceIds}
        onChange={choices.setSourceIds}
      />
      <span className="x-field-label">{t('xr.build.edition')}</span>
      <Chips<YearChoice>
        label={t('xr.build.edition')}
        options={yearOptions}
        selected={choices.years}
        onChange={choices.setYears}
      />
    </>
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
      </div>
    </PageSection>
  );
}
