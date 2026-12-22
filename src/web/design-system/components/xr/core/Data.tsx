import type { ReactNode } from 'react';
import { cx } from './cx.js';
import type { LucideIcon } from './icons.js';
import './data.css';

/** One number with its label and what it counts ("Accuracy · correct ÷ answered"). */
export function Stat(props: { label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="x-stat">
      <dt className="x-stat-label">{props.label}</dt>
      <dd className="x-stat-value x-tnum">{props.value}</dd>
      {props.detail && <dd className="x-stat-detail">{props.detail}</dd>}
    </div>
  );
}

export function Stats({ label, children }: { label: string; children: ReactNode }) {
  return (
    <dl className="x-stats" aria-label={label}>
      {children}
    </dl>
  );
}

/** Nothing here yet: one sentence about why, and the one action that fills it. */
export function EmptyState(props: {
  icon: LucideIcon;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
}) {
  const Glyph = props.icon;
  return (
    <div className="x-empty">
      <Glyph className="x-icon x-empty-icon" aria-hidden="true" />
      <p className="x-empty-title">{props.title}</p>
      {props.body && <p className="x-empty-body">{props.body}</p>}
      {props.action}
    </div>
  );
}

export interface Column<R> {
  key: string;
  label: ReactNode;
  /** Right-aligned tabular figures. */
  numeric?: boolean;
  /** Dropped on phones (the row keeps its essentials). */
  secondary?: boolean;
  render(row: R): ReactNode;
}

interface DataTableProps<R> {
  caption: string;
  columns: readonly Column<R>[];
  rows: readonly R[];
  rowKey(row: R): string;
  /** Selected rows are marked for bulk actions. */
  selected?: (row: R) => boolean;
}

/** A plain, scrollable table: header, aligned figures, nothing decorative. */
export function DataTable<R>(props: DataTableProps<R>) {
  const cell = (c: Column<R>) => cx(c.numeric && 'x-num', c.secondary && 'x-secondary');
  return (
    <div className="x-table-wrap">
      <table className="x-table">
        <caption className="x-sr">{props.caption}</caption>
        <thead>
          <tr>
            {props.columns.map((c) => (
              <th key={c.key} scope="col" className={cell(c)}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.rows.map((row) => (
            <tr key={props.rowKey(row)} data-selected={props.selected?.(row) || undefined}>
              {props.columns.map((c) => (
                <td key={c.key} className={cell(c)}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
