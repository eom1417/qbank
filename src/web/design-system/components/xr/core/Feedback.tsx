import type { ReactNode } from 'react';
import { cx } from './cx.js';
import type { LucideIcon } from './icons.js';
import './controls.css';

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'flag' | 'fav' | 'mark';

/** A short status word; always text, never colour alone. */
export function Badge({
  tone = 'neutral',
  icon: Glyph,
  children,
}: {
  tone?: Tone;
  icon?: LucideIcon | undefined;
  children: ReactNode;
}) {
  return (
    <span className={cx('x-badge', `x-badge--${tone}`)}>
      {Glyph && <Glyph className="x-icon x-icon--s" aria-hidden="true" />}
      {children}
    </span>
  );
}

/**
 * Determinate progress from real values only. A running step is held below 100 % until the
 * server says it is finished (PRF-03, DF-28).
 */
export function ProgressBar({
  value,
  max,
  label,
  running = false,
  size = 'default',
}: {
  value: number;
  max: number;
  label: string;
  running?: boolean;
  size?: 'thin' | 'default';
}) {
  const ratio = max > 0 ? Math.min(value / max, running ? 0.99 : 1) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cx('x-progress', size === 'thin' && 'x-progress--thin')}
    >
      <span className="x-progress-fill" style={{ inlineSize: `${(ratio * 100).toFixed(2)}%` }} />
    </div>
  );
}

/** Progress whose total is unknown: no number is shown or invented. */
export function ProgressUnknown({ label }: { label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuetext={label} className="x-progress">
      <span className="x-progress-stripe" />
    </div>
  );
}

/** Inline save/sync status ("Saved", "Saving…", "Not saved · Retry"). */
export function InlineStatus({
  tone,
  icon: Glyph,
  children,
}: {
  tone: 'quiet' | 'danger';
  icon?: LucideIcon | undefined;
  children: ReactNode;
}) {
  return (
    <span role="status" className={cx('x-status', tone === 'danger' && 'x-status--danger')}>
      {Glyph && <Glyph className="x-icon x-icon--s" aria-hidden="true" />}
      {children}
    </span>
  );
}

/** A persistent contextual notice inside content (retention, simulation, AI disclosure). */
export function Callout({
  icon: Glyph,
  children,
  tone = 'info',
}: {
  icon: LucideIcon;
  children: ReactNode;
  tone?: 'info' | 'warning';
}) {
  return (
    <div className={cx('x-callout', tone === 'warning' && 'x-callout--warning')}>
      <Glyph className="x-icon" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
