import { useState } from 'react';
import {
  Button,
  ChoiceList,
  MutedText,
  Stack,
  TextField,
  type Choice,
} from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';

/** Search past this many choices. */
const SEARCH_FROM = 8;

/** Select every shown choice, or none. */
function ListActions({ onAll, onClear }: { onAll(): void; onClear(): void }) {
  const { t } = useI18n();
  return (
    <div className="qb-row">
      <Button variant="secondary" onClick={onAll}>
        {t('study.scope.all')}
      </Button>
      <Button variant="secondary" onClick={onClear}>
        {t('study.scope.clear')}
      </Button>
    </div>
  );
}

interface FilterProps {
  legend: string;
  choices: Choice[];
  selected: string[];
  onChange(selected: string[]): void;
}

/** Searching a long list of choices by name. */
function SearchBox(props: { legend: string; query: string; onQuery(query: string): void }) {
  const { t } = useI18n();
  return (
    <TextField
      label={`${props.legend}: ${t('study.scope.search')}`}
      type="search"
      value={props.query}
      onChange={(e) => props.onQuery(e.target.value)}
    />
  );
}

/** A multi-choice filter: searchable when long, with select all and clear; none chosen is all. */
export function FilterList(props: FilterProps) {
  const { legend, choices, selected, onChange } = props;
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  if (choices.length === 0) return null;
  const needle = query.trim().toLocaleLowerCase();
  const shown = choices.filter((c) => !needle || c.label.toLocaleLowerCase().includes(needle));
  const searchable = choices.length > SEARCH_FROM;
  const all = () => onChange([...new Set([...selected, ...shown.map((c) => c.value)])]);
  return (
    <Stack>
      {searchable && <SearchBox legend={legend} query={query} onQuery={setQuery} />}
      <ChoiceList
        legend={legend}
        choices={shown}
        selected={selected}
        multiple
        onChange={onChange}
      />
      <ListActions onAll={all} onClear={() => onChange([])} />
      {selected.length === 0 && <MutedText>{t('study.scope.none')}</MutedText>}
    </Stack>
  );
}
