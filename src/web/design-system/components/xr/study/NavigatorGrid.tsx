import { useRef, useState, type KeyboardEvent } from 'react';
import { Bookmark, Check, Flag, Lock, X } from '../core/icons.js';
import { useXrText } from '../i18n/text.js';
import { isMarked, sectionsOf } from './map-model.js';
import type { MapCell } from './model.js';
import './navigator.css';

interface GridProps {
  cells: readonly MapCell[];
  current: number;
  usesMark: boolean;
  onGo(position: number): void;
}

/** The cells' accessible name: number and every state in words. */
function useCellName(usesMark: boolean) {
  const t = useXrText();
  return (cell: MapCell, current: boolean) =>
    [
      t('nav.cell', { n: cell.position + 1 }),
      current ? t('nav.current') : '',
      t(cell.answered ? 'nav.answered' : 'nav.unanswered'),
      isMarked(cell) ? t(usesMark ? 'nav.marked' : 'nav.flagged') : '',
      cell.result ? t(cell.result === 'correct' ? 'nav.correct' : 'nav.incorrect') : '',
      cell.locked ? t('nav.locked') : '',
    ]
      .filter(Boolean)
      .join(', ');
}

/** Number of cells in the first visual row, for up/down arrow moves. */
function columnsOf(grid: HTMLElement | null): number {
  const cells = grid ? [...grid.querySelectorAll<HTMLElement>('.x-cell')] : [];
  const top = cells[0]?.offsetTop;
  const first = cells.findIndex((c) => c.offsetTop !== top);
  return first > 0 ? first : Math.max(cells.length, 1);
}

function step(event: KeyboardEvent, columns: number): number {
  const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
  const across = rtl ? -1 : 1;
  const moves: Record<string, number> = {
    ArrowRight: across,
    ArrowLeft: -across,
    ArrowDown: columns,
    ArrowUp: -columns,
  };
  return moves[event.key] ?? 0;
}

interface CellProps {
  cell: MapCell;
  here: boolean;
  focused: boolean;
  usesMark: boolean;
  name: string;
  onGo(position: number): void;
}

function CellGlyphs({ cell, usesMark }: { cell: MapCell; usesMark: boolean }) {
  const MarkGlyph = usesMark ? Bookmark : Flag;
  const ResultGlyph = cell.result === 'correct' ? Check : X;
  const kind = usesMark ? 'mark' : 'flag';
  return (
    <>
      {isMarked(cell) && <MarkGlyph className="x-cell-mark" data-kind={kind} aria-hidden="true" />}
      {cell.result && <ResultGlyph className="x-cell-result" aria-hidden="true" />}
      {cell.locked && <Lock className="x-cell-result" aria-hidden="true" />}
    </>
  );
}

function Cell({ cell, here, focused, usesMark, name, onGo }: CellProps) {
  return (
    <button
      type="button"
      role="listitem"
      data-pos={cell.position}
      className="x-cell x-tnum"
      data-answered={cell.answered ? true : undefined}
      data-result={cell.result}
      aria-current={here ? 'step' : undefined}
      aria-label={name}
      aria-disabled={cell.locked ? true : undefined}
      tabIndex={focused ? 0 : -1}
      onClick={() => {
        if (!cell.locked) onGo(cell.position);
      }}
    >
      {cell.position + 1}
      <CellGlyphs cell={cell} usesMark={usesMark} />
    </button>
  );
}

function Section(props: GridProps & { section: MapCell[]; titled: boolean; focus: number }) {
  const t = useXrText();
  const name = useCellName(props.usesMark);
  const { section } = props;
  const from = (section[0]?.position ?? 0) + 1;
  const to = (section.at(-1)?.position ?? 0) + 1;
  return (
    <section className="x-navsec">
      {props.titled && <h4 className="x-navsec-title x-tnum">{t('nav.range', { from, to })}</h4>}
      <div className="x-cells" role="list">
        {section.map((cell) => (
          <Cell
            key={cell.position}
            cell={cell}
            here={cell.position === props.current}
            focused={cell.position === props.focus}
            usesMark={props.usesMark}
            name={name(cell, cell.position === props.current)}
            onGo={props.onGo}
          />
        ))}
      </div>
    </section>
  );
}

/** A compact, calm grid of question numbers: current, answered, marked and result at a glance. */
export function NavigatorGrid(props: GridProps) {
  const { cells, current } = props;
  const grid = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState(current);
  const onKey = (event: KeyboardEvent) => {
    const delta = step(event, columnsOf(grid.current));
    if (!delta) return;
    event.preventDefault();
    const index =
      Math.max(
        cells.findIndex((c) => c.position === focus),
        0,
      ) + delta;
    const target = cells[Math.min(Math.max(index, 0), cells.length - 1)];
    if (!target) return;
    setFocus(target.position);
    grid.current?.querySelector<HTMLElement>(`[data-pos="${target.position}"]`)?.focus();
  };
  const sections = sectionsOf(cells);
  const reachable = cells.some((c) => c.position === focus) ? focus : (cells[0]?.position ?? -1);
  return (
    <div ref={grid} className="x-navgrid" onKeyDown={onKey}>
      {sections.map((section) => (
        <Section
          key={section[0]?.position ?? 0}
          {...props}
          section={section}
          titled={sections.length > 1}
          focus={reachable}
        />
      ))}
    </div>
  );
}
