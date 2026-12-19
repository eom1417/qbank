import { useState } from 'react';
import { Button, MutedText, Row, Stack, Subtitle } from '../../design-system/index.js';
import { useI18n, type MessageKey } from '../../platform/i18n/i18n.js';

/** One number of the map: where it is, answered, flagged, and (Tutor, once sent) right or not. */
export interface MapItem {
  position: number;
  answered: boolean;
  flagged: boolean;
  correct?: boolean | null | undefined;
}

type Filter = 'all' | 'flagged' | 'answered' | 'empty';

const FILTERS: Record<Filter, (item: MapItem) => boolean> = {
  all: () => true,
  flagged: (item) => item.flagged,
  answered: (item) => item.answered,
  empty: (item) => !item.answered,
};

const FILTER_LABEL: Record<Filter, MessageKey> = {
  all: 'exam.map.all',
  flagged: 'exam.map.only.flagged',
  answered: 'exam.map.only.answered',
  empty: 'exam.map.only.empty',
};

/** A symbol and words with each number, never colour alone (FR-13-008, NAV-01). */
function labelOf(item: MapItem, current: boolean, t: (key: MessageKey) => string) {
  const parts = [item.answered ? `✓ ${t('exam.map.answered')}` : `– ${t('exam.map.empty')}`];
  if (item.flagged) parts.push(`⚑ ${t('exam.map.flagged')}`);
  if (item.correct === true) parts.push(t('exam.map.right'));
  if (item.correct === false) parts.push(`✕ ${t('exam.map.wrong')}`);
  if (current) parts.push(t('exam.map.current'));
  return `${item.position + 1}: ${parts.join(' · ')}`;
}

/** Each filter with its live count, pressed while it is on. */
function FilterButtons(props: {
  items: readonly MapItem[];
  filter: Filter;
  onFilter(filter: Filter): void;
}) {
  const { t } = useI18n();
  return (Object.keys(FILTERS) as Filter[]).map((key) => (
    <Button
      key={key}
      variant="ghost"
      aria-pressed={props.filter === key}
      onClick={() => props.onFilter(key)}
    >
      {`${t(FILTER_LABEL[key])} (${props.items.filter(FILTERS[key]).length})`}
    </Button>
  ));
}

/** The first flagged number after the current one, round to the start (NAV-02). */
function nextFlagged<T extends MapItem>(
  items: readonly T[],
  current: number,
  canGo: (i: T) => boolean,
) {
  const after = [...items.slice(current + 1), ...items.slice(0, current + 1)];
  return after.find((item) => item.flagged && item.position !== current && canGo(item));
}

/**
 * The session's numbers (Tutor and Exam, NAV-01/02): all, flagged, answered or not answered
 * with live counts, a jump to the next flagged one, moving only where the rules allow.
 */
export function ExamMap<T extends MapItem>({
  items,
  current,
  canGo,
  onGo,
}: {
  items: readonly T[];
  current: number;
  canGo(item: T): boolean;
  onGo(position: number): void;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<Filter>('all');
  const shown = items.filter(FILTERS[filter]);
  const flagged = nextFlagged(items, current, canGo);
  return (
    <Stack>
      <Subtitle>{t('exam.map')}</Subtitle>
      <Row>
        <FilterButtons items={items} filter={filter} onFilter={setFilter} />
        {flagged && (
          <Button variant="secondary" onClick={() => onGo(flagged.position)}>
            {t('exam.map.nextFlagged')}
          </Button>
        )}
      </Row>
      <Row>
        {shown.map((item) => (
          <Button
            key={item.position}
            variant={item.position === current ? 'primary' : 'secondary'}
            aria-current={item.position === current ? 'step' : undefined}
            disabled={!canGo(item)}
            onClick={() => onGo(item.position)}
          >
            {labelOf(item, item.position === current, t)}
          </Button>
        ))}
      </Row>
      {shown.length === 0 && <MutedText>{t('exam.map.none')}</MutedText>}
    </Stack>
  );
}
