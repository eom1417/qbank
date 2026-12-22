import type { KeyboardEvent, ReactNode } from 'react';
import { cx } from './cx.js';
import { arrowTarget, focusSibling } from './roving.js';
import './controls.css';

export interface Segment<T extends string> {
  value: T;
  label: ReactNode;
  /** A count shown after the label (e.g. navigator filters). */
  count?: number | undefined;
}

interface SegmentedProps<T extends string> {
  label: string;
  segments: readonly Segment<T>[];
  value: T;
  onChange(value: T): void;
  size?: 'compact' | 'default';
  stretch?: boolean;
}

/** Mutually exclusive choices as one control (radio-group semantics, arrows move). */
export function Segmented<T extends string>(props: SegmentedProps<T>) {
  const { segments, value, onChange } = props;
  const move = (event: KeyboardEvent<HTMLElement>, index: number) => {
    const to = arrowTarget(event, index, segments.length);
    const next = to === null ? undefined : segments[to];
    if (!next || to === null) return;
    onChange(next.value);
    focusSibling(event, to);
  };
  return (
    <div
      role="radiogroup"
      aria-label={props.label}
      className={cx(
        'x-seg',
        props.size === 'compact' && 'x-seg--compact',
        props.stretch && 'x-seg--stretch',
      )}
    >
      {segments.map((segment, index) => {
        const on = segment.value === value;
        return (
          <button
            key={segment.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            className="x-seg-item"
            onClick={() => onChange(segment.value)}
            onKeyDown={(event) => move(event, index)}
          >
            <span>{segment.label}</span>
            {segment.count !== undefined && (
              <span className="x-seg-count x-tnum">{segment.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
