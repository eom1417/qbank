import { useEffect, useRef } from 'react';
import type { MarkKind } from './model.js';

export interface StudyKeyActions {
  choose(index: number): void;
  eliminate(index: number): void;
  primary(): void;
  move(step: 1 | -1): void;
  toggle(kind: MarkKind): void;
  highlight(): void;
  notes(): void;
  navigator(): void;
  nextMarked(): void;
  finish(): void;
  help(): void;
  close(): void;
}

const TYPING =
  'textarea, select, [contenteditable="true"], input:not([type=radio]):not([type=checkbox])';
/** Places that already use arrow keys (grid, segmented, toolbars, menus). */
const OWNS_ARROWS = '[role=grid], [role=radiogroup], [role=toolbar], [role=menu], .x-nav';

/** Shortcuts stand down while typing, inside dialogs and for browser or system chords. */
function standsDown(event: KeyboardEvent): boolean {
  const target = event.target instanceof Element ? event.target : null;
  if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return true;
  if (target?.closest(TYPING)) return true;
  return document.querySelector('dialog[open]') !== null;
}

function digitAction(event: KeyboardEvent, a: StudyKeyActions) {
  const digit = /^Digit([1-9])$/.exec(event.code);
  if (!digit) return undefined;
  const index = Number(digit[1]) - 1;
  return event.shiftKey ? () => a.eliminate(index) : () => a.choose(index);
}

function arrowAction(event: KeyboardEvent, a: StudyKeyActions) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return undefined;
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest(OWNS_ARROWS)) return undefined;
  const forward = (event.key === 'ArrowRight') !== (document.documentElement.dir === 'rtl');
  return () => a.move(forward ? 1 : -1);
}

function letterAction(event: KeyboardEvent, a: StudyKeyActions) {
  const target = event.target instanceof Element ? event.target : null;
  const onControl = target?.closest('button, a, summary') !== null;
  const table: Record<string, () => void> = {
    f: () => a.toggle('flag'),
    F: a.nextMarked,
    m: () => a.toggle('mark'),
    s: () => a.toggle('fav'),
    h: a.highlight,
    n: a.notes,
    g: a.navigator,
    e: a.finish,
    '?': a.help,
    Escape: a.close,
  };
  if (event.key === 'Enter' && !onControl) return a.primary;
  return table[event.key];
}

/** The study workspace's keyboard map (one owner; the shortcuts dialog lists the same keys). */
export function useStudyKeys(actions: StudyKeyActions) {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (standsDown(event)) return;
      const a = latest.current;
      const act = digitAction(event, a) ?? arrowAction(event, a) ?? letterAction(event, a);
      if (!act) return;
      event.preventDefault();
      act();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
