import type { Highlight, HighlightColor } from './model.js';

/** A stretch of one field's text, by character offsets. */
export interface Span {
  field: string;
  start: number;
  end: number;
}

const overlaps = (h: Highlight, s: Span) =>
  h.field === s.field && h.start < s.end && s.start < h.end;

/** The parts of the list left after cutting `span` out (other fields untouched). */
function cut(list: readonly Highlight[], span: Span): Highlight[] {
  return list.flatMap((h) => {
    if (!overlaps(h, span)) return [h];
    const parts: Highlight[] = [];
    if (h.start < span.start) parts.push({ ...h, end: span.start });
    if (h.end > span.end) parts.push({ ...h, id: `${h.id}~`, start: span.end });
    return parts;
  });
}

/** Joins touching or overlapping highlights of the same colour in the same field. */
function merge(list: readonly Highlight[]): Highlight[] {
  const sorted = [...list].sort((a, b) => a.field.localeCompare(b.field) || a.start - b.start);
  const out: Highlight[] = [];
  for (const h of sorted) {
    const last = out[out.length - 1];
    if (last && last.field === h.field && last.color === h.color && h.start <= last.end)
      out[out.length - 1] = { ...last, end: Math.max(last.end, h.end) };
    else out.push(h);
  }
  return out;
}

/** Adds a highlight: the new colour wins where it overlaps; same colours merge. */
export function addHighlight(
  list: readonly Highlight[],
  span: Span,
  color: HighlightColor,
  id: string,
): Highlight[] {
  if (span.end <= span.start) return [...list];
  return merge([...cut(list, span), { ...span, id, color }]);
}

/** True when the span touches at least one highlight (offer "Remove"). */
export const touchesHighlight = (list: readonly Highlight[], span: Span) =>
  list.some((h) => overlaps(h, span));

/**
 * Removes every highlight the selection touches, whole. Cutting only the selected words
 * left fragments behind (a long-press selects one word inside a highlighted sentence).
 */
export const removeTouching = (list: readonly Highlight[], span: Span): Highlight[] =>
  list.filter((h) => !overlaps(h, span));

/** Removes one highlight (the one tapped), leaving its neighbours. */
export const removeHighlight = (list: readonly Highlight[], id: string): Highlight[] =>
  list.filter((h) => h.id !== id);

/** Gives one highlight a new colour; it joins a touching highlight of that colour. */
export function recolorHighlight(
  list: readonly Highlight[],
  id: string,
  color: HighlightColor,
): Highlight[] {
  const target = list.find((h) => h.id === id);
  if (!target) return [...list];
  return merge(list.map((h) => (h.id === id ? { ...h, color } : h)));
}
