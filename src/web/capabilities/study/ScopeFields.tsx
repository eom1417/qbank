import { Checkbox, Stack } from '../../design-system/index.js';
import { FilterList } from './FilterList.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import type { useScopeChoices, YearChoice } from './use-scope-choices.js';

type Choices = ReturnType<typeof useScopeChoices>;

const yearValue = (year: YearChoice) => String(year);
const yearOf = (value: string): YearChoice => (value === 'none' ? 'none' : Number(value));

const NO_YEAR: YearChoice = 'none';

/** The books of the chosen banks, and their edition years (M42). */
function BookFields({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  const years = [...new Set(choices.books.map((b) => b.editionYear ?? NO_YEAR))].sort();
  const books = choices.books.map((b) => ({
    value: b.id,
    label: b.editionYear ? b.fileName + ' (' + String(b.editionYear) + ')' : b.fileName,
  }));
  const severalYears = years.length > 1;
  const yearChoices = years.map((y) => ({
    value: yearValue(y),
    label: y === 'none' ? t('study.scope.noYear') : String(y),
  }));
  return (
    <Stack>
      <FilterList
        legend={t('study.scope.sources')}
        choices={books}
        selected={choices.sourceIds}
        onChange={choices.setSourceIds}
      />
      {severalYears && (
        <FilterList
          legend={t('study.scope.years')}
          choices={yearChoices}
          selected={choices.years.map(yearValue)}
          onChange={(values) => choices.setYears(values.map(yearOf))}
        />
      )}
    </Stack>
  );
}

/** Systems and topics the chosen books hold, and the unclassified questions (M42). */
export function ScopeFields({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  const asChoices = (tags: Choices['tags']['topics']) =>
    tags.map((tag) => ({ value: tag.id, label: `${tag.name} (${tag.questions})` }));
  return (
    <Stack>
      <BookFields choices={choices} />
      <FilterList
        legend={t('study.scope.systems')}
        choices={asChoices(choices.tags.systems)}
        selected={choices.systemTagIds}
        onChange={choices.setSystemTagIds}
      />
      <FilterList
        legend={t('study.scope.topics')}
        choices={asChoices(choices.tags.topics)}
        selected={choices.tagIds}
        onChange={choices.setTagIds}
      />
      {choices.tags.untagged > 0 && (
        <Checkbox
          label={`${t('study.scope.untagged')} (${choices.tags.untagged})`}
          checked={choices.untaggedOnly}
          onChange={(e) => choices.setUntaggedOnly(e.target.checked)}
        />
      )}
    </Stack>
  );
}
