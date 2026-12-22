import type { KeyboardEvent } from 'react';

/**
 * The index an arrow key moves to in a one-row group (tabs, segmented control), mirrored in
 * right-to-left text. Null for any other key.
 */
export function arrowTarget(event: KeyboardEvent<HTMLElement>, index: number, count: number) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (step === undefined || count === 0) return null;
  event.preventDefault();
  const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
  const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
  return (index + (rtl && horizontal ? -step : step) + count) % count;
}

/** Moves focus to the sibling at `index` within the same group. */
export function focusSibling(event: KeyboardEvent<HTMLElement>, index: number) {
  const target = event.currentTarget.parentElement?.children[index];
  if (target instanceof HTMLElement) target.focus();
}
