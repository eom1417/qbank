import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Chips } from '../../../design-system/components/xr/core/Chips.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Info } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { bookTitle } from '../../sources/book-title.js';
import { choiceOf, type YearChoice } from '../scope-facets.js';
import type { StudyBank } from '../use-study-libraries.js';
import type { Choices, Setup } from './builder-model.js';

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
  const books = choices.books.map((b) => ({
    value: b.id,
    label: bookTitle(b.fileName),
    count: b.questions,
  }));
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

/** Names removed by a choice above them, and why (FLT-03); nothing when none was. */
function RemovedNote({ names, why }: { names: readonly string[]; why: string }) {
  if (names.length === 0) return null;
  return <Callout icon={Info}>{fill(why, { names: names.join(', ') })}</Callout>;
}

/** The notice of picks removed because the choices above no longer offer them. */
export function DroppedNote({ choices }: { choices: Choices }) {
  const { t } = useI18n();
  return <RemovedNote names={choices.dropped} why={t('xr.g3.dropped')} />;
}

function BankTick({ setup, bank }: { setup: Setup; bank: StudyBank }) {
  const { t } = useI18n();
  const { ticked, toggle } = setup.bankChoice;
  return (
    <Checkbox
      label={<bdi>{bank.name}</bdi>}
      hint={bank.sharedBy ? fill(t('xr.build.sharedBy'), { name: bank.sharedBy }) : undefined}
      checked={ticked.includes(bank.id)}
      onChange={() => toggle(bank.id)}
    />
  );
}

/** 2 · Source: the banks, own and shared, then the books and edition years in them. */
export function SourceSection({ setup }: { setup: Setup }) {
  const { t } = useI18n();
  const { banks, removed } = setup.bankChoice;
  return (
    <>
      <PageSection title={t('xr.build.source')}>
        <div className="x-form">
          {banks.map((b) => (
            <BankTick key={b.id} setup={setup} bank={b} />
          ))}
          <p className="x-hint">{t('xr.build.noBank')}</p>
          <BookChips choices={setup.choices} />
        </div>
      </PageSection>
      <RemovedNote names={removed} why={t('xr.build.oneLibrary')} />
      <DroppedNote choices={setup.choices} />
    </>
  );
}
