import { useState } from 'react';
import { Button, IconButton } from '../core/Button.js';
import { Bookmark, Flag, LayoutGrid, List, ArrowRight } from '../core/icons.js';
import { Segmented } from '../core/Segmented.js';
import { useXrText } from '../i18n/text.js';
import {
  countsOf,
  isMarked,
  matches,
  nextMarked,
  type FilterSegment,
  type MapFilter,
} from './map-model.js';
import type { MapCell } from './model.js';
import { NavigatorGrid } from './NavigatorGrid.js';
import './navigator.css';

export interface NavigatorProps {
  cells: readonly MapCell[];
  current: number;
  /** Exam convention: "Marked for review" (session) instead of the library Flag. */
  usesMark: boolean;
  /** Correct/incorrect filters (Tutor answered items, finished review). Never in a running exam. */
  showResults: boolean;
  onGo(position: number): void;
  /** Filter to open with (finish review sends "unanswered" or "marked"). */
  initialFilter?: MapFilter | undefined;
}

const MAIN: readonly MapFilter[] = ['all', 'unanswered', 'marked', 'answered'];
const RESULTS: readonly MapFilter[] = ['correct', 'incorrect'];
const FILTER_KEY = {
  all: 'nav.f.all',
  unanswered: 'nav.f.unanswered',
  marked: 'nav.f.flagged',
  answered: 'nav.f.answered',
  correct: 'nav.f.correct',
  incorrect: 'nav.f.incorrect',
} as const;

interface FilterProps extends NavigatorProps {
  filter: MapFilter;
  onFilter(filter: MapFilter): void;
}

function useSegments(cells: readonly MapCell[], usesMark: boolean) {
  const t = useXrText();
  const n = countsOf(cells);
  return (value: MapFilter): FilterSegment => ({
    value,
    label: value === 'marked' && usesMark ? t('nav.f.marked') : t(FILTER_KEY[value]),
    count: n[value],
  });
}

function ResultFilters({ cells, usesMark, filter, onFilter }: FilterProps) {
  const t = useXrText();
  const segment = useSegments(cells, usesMark);
  return (
    <Segmented
      label={t('nav.results')}
      segments={RESULTS.map(segment)}
      value={filter}
      onChange={onFilter}
      size="compact"
      stretch={true}
    />
  );
}

function Filters(props: FilterProps) {
  const t = useXrText();
  const segment = useSegments(props.cells, props.usesMark);
  return (
    <div className="x-nav-filters">
      <Segmented
        label={t('nav.filter')}
        segments={MAIN.map(segment)}
        value={MAIN.includes(props.filter) ? props.filter : 'all'}
        onChange={props.onFilter}
        size="compact"
        stretch={true}
      />
      {props.showResults && <ResultFilters {...props} />}
    </div>
  );
}

function ListView({ cells, current, usesMark, onGo }: NavigatorProps) {
  const t = useXrText();
  return (
    <ol className="x-navlist">
      {cells.map((cell) => (
        <li key={cell.position}>
          <button
            type="button"
            className="x-navrow"
            aria-current={cell.position === current ? 'step' : undefined}
            disabled={cell.locked}
            onClick={() => onGo(cell.position)}
          >
            <span className="x-navrow-n x-tnum">{cell.position + 1}</span>
            <span className="x-navrow-text">{cell.preview}</span>
            <span className="x-navrow-state">
              {isMarked(cell) &&
                (usesMark ? (
                  <Bookmark className="x-icon x-icon--s" aria-label={t('nav.marked')} />
                ) : (
                  <Flag className="x-icon x-icon--s x-flagtone" aria-label={t('nav.flagged')} />
                ))}
              {t(cell.answered ? 'nav.answered' : 'nav.unanswered')}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function Legend({ usesMark, showResults }: { usesMark: boolean; showResults: boolean }) {
  const t = useXrText();
  return (
    <dl className="x-legend">
      <div>
        <dt className="x-cell x-cell--sample" aria-current="step">
          1
        </dt>
        <dd>{t('nav.current')}</dd>
      </div>
      <div>
        <dt className="x-cell x-cell--sample" data-answered>
          2
        </dt>
        <dd>{t('nav.answered')}</dd>
      </div>
      <div>
        <dt className="x-cell x-cell--sample">3</dt>
        <dd>{t('nav.unanswered')}</dd>
      </div>
      <div>
        <dt className="x-cell x-cell--sample">
          4
          {usesMark ? (
            <Bookmark className="x-cell-mark" data-kind="mark" />
          ) : (
            <Flag className="x-cell-mark" data-kind="flag" />
          )}
        </dt>
        <dd>{t(usesMark ? 'nav.marked' : 'nav.flagged')}</dd>
      </div>
      {showResults && (
        <div>
          <dt className="x-cell x-cell--sample" data-result="incorrect" data-answered>
            5
          </dt>
          <dd>{t('nav.incorrect')}</dd>
        </div>
      )}
    </dl>
  );
}

/** The question map: live filters, next marked, grid or list, legend. Works from 10 to 200+. */
export function Navigator(props: NavigatorProps) {
  const t = useXrText();
  const [filter, setFilter] = useState<MapFilter>(props.initialFilter ?? 'all');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const shown = props.cells.filter((cell) => matches(filter, cell));
  const next = nextMarked(props.cells, props.current);
  return (
    <div className="x-nav">
      <Filters {...props} filter={filter} onFilter={setFilter} />
      <div className="x-nav-actions">
        <Button
          size="compact"
          variant="secondary"
          icon={props.usesMark ? Bookmark : Flag}
          trailingIcon={ArrowRight}
          disabled={next === null}
          onClick={() => next !== null && props.onGo(next)}
        >
          {t(props.usesMark ? 'nav.nextMarked' : 'nav.nextFlagged')}
        </Button>
        <IconButton
          size="compact"
          icon={view === 'grid' ? List : LayoutGrid}
          label={t(view === 'grid' ? 'nav.asList' : 'nav.asGrid')}
          onClick={() => setView(view === 'grid' ? 'list' : 'grid')}
        />
      </div>
      {shown.length === 0 && <p className="x-nav-empty">{t('nav.none')}</p>}
      {view === 'grid' ? (
        <NavigatorGrid {...props} cells={shown} />
      ) : (
        <ListView {...props} cells={shown} />
      )}
      <Legend usesMark={props.usesMark} showResults={props.showResults} />
    </div>
  );
}
