import { useState, type ReactNode } from 'react';
import { DataTable, type Column } from './Data.js';
import { Segmented } from './Segmented.js';
import './charts.css';

export interface TrendPoint {
  label: string;
  /** 0–100 (a percentage). */
  value: number;
  /** How many answers the point stands for (shown with it, never hidden). */
  n: number;
}

const pct = (v: number) => `${v.toFixed(2)}%`;
const xOf = (i: number, count: number) => (count < 2 ? 50 : (i / (count - 1)) * 100);

interface PointsProps {
  points: readonly TrendPoint[];
  describe(point: TrendPoint): string;
  active: number | null;
  onActive(index: number | null): void;
}

/** Each point's mark and a wider, focusable hit area that announces it. */
function PlotPoints({ points, describe, active, onActive }: PointsProps) {
  return (
    <ol className="x-chart-points">
      {points.map((p, i) => (
        <li
          key={p.label}
          tabIndex={0}
          className="x-chart-hit"
          aria-label={describe(p)}
          data-active={active === i || undefined}
          style={{ insetInlineStart: pct(xOf(i, points.length)) }}
          onPointerEnter={() => onActive(i)}
          onFocus={() => onActive(i)}
          onBlur={() => onActive(null)}
        >
          <span className="x-chart-dot" style={{ insetBlockStart: pct(100 - p.value) }} />
        </li>
      ))}
    </ol>
  );
}

interface TrendProps {
  label: string;
  points: readonly TrendPoint[];
  describe(point: TrendPoint): string;
}

function TrendPlot({ label, points, describe }: TrendProps) {
  const [active, setActive] = useState<number | null>(null);
  const path = points.map((p, i) => `${xOf(i, points.length)},${100 - p.value}`).join(' ');
  const shown = active === null ? null : points[active];
  return (
    <figure className="x-chart" aria-label={label}>
      <div className="x-chart-plot" onPointerLeave={() => setActive(null)}>
        {[100, 50, 0].map((v) => (
          <span key={v} className="x-chart-grid" style={{ insetBlockStart: pct(100 - v) }}>
            <span className="x-chart-tick x-tnum">{v}%</span>
          </span>
        ))}
        <svg
          className="x-chart-svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline className="x-chart-line" points={path} />
        </svg>
        <PlotPoints points={points} describe={describe} active={active} onActive={setActive} />
        {shown && active !== null && (
          <span
            className="x-chart-tip"
            role="status"
            style={{ insetInlineStart: pct(xOf(active, points.length)) }}
          >
            {describe(shown)}
          </span>
        )}
      </div>
      <div className="x-chart-axis" aria-hidden="true">
        <span>{points[0]?.label}</span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </figure>
  );
}

interface ViewLabels {
  chart: string;
  table: string;
  view: string;
}

/** A chart with its data one switch away: every chart has a table view. */
function ChartOrTable(props: { labels: ViewLabels; chart: ReactNode; table: ReactNode }) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const segments = [
    { value: 'chart' as const, label: props.labels.chart },
    { value: 'table' as const, label: props.labels.table },
  ];
  return (
    <div className="x-chart-frame">
      <Segmented
        label={props.labels.view}
        size="compact"
        value={view}
        segments={segments}
        onChange={(next) => setView(next)}
      />
      {view === 'chart' ? props.chart : props.table}
    </div>
  );
}

/** Accuracy over time: one series, one axis (0–100 %), the count behind every point. */
export function TrendChart(
  props: TrendProps & { columns: readonly Column<TrendPoint>[]; labels: ViewLabels },
) {
  const table = (
    <DataTable
      caption={props.label}
      columns={props.columns}
      rows={props.points}
      rowKey={(p) => p.label}
    />
  );
  return <ChartOrTable labels={props.labels} chart={<TrendPlot {...props} />} table={table} />;
}

export interface BarDatum {
  id: string;
  label: string;
  value: number;
  /** Printed beside the bar ("62% · 18 answered"). */
  text: string;
}

/** Magnitudes in one hue, longest scale 0–100 %, every value printed (no colour-only reading). */
export function BarList({ label, data }: { label: string; data: readonly BarDatum[] }) {
  return (
    <ul className="x-bars" aria-label={label}>
      {data.map((d) => (
        <li key={d.id} className="x-bars-row" tabIndex={0} aria-label={`${d.label}: ${d.text}`}>
          <span className="x-bars-label">{d.label}</span>
          <span className="x-bars-track" aria-hidden="true">
            <span
              className="x-bars-fill"
              style={{ inlineSize: pct(Math.max(0, Math.min(100, d.value))) }}
            />
          </span>
          <span className="x-bars-text x-tnum" aria-hidden="true">
            {d.text}
          </span>
        </li>
      ))}
    </ul>
  );
}
