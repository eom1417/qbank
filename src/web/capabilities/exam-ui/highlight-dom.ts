/**
 * The browser side of highlights (STU-04): DOM points to raw offsets and back. A laid-out text
 * marks its field with `data-text-key` and each run of text with its raw offset in `data-raw`.
 */

export interface HighlightTarget {
  field: string;
  start: number;
  end: number;
}

const HIGHLIGHT_NAME = 'qb-hl';

/** Whether the browser paints highlights itself (Chrome 105+, Safari 17.2+, Firefox 140+). */
export const nativeHighlights = () => typeof CSS !== 'undefined' && 'highlights' in CSS;

const elementOf = (node: Node | null) =>
  node instanceof Element ? node : (node?.parentElement ?? null);

const fieldOf = (node: Node | null) =>
  elementOf(node)?.closest<HTMLElement>('[data-text-key]') ?? null;

const runStart = (run: Element) => Number((run as HTMLElement).dataset['raw']);

/** The first run of text at or inside a node. */
const firstRun = (node: Node) =>
  elementOf(node)?.closest('[data-raw]') ?? elementOf(node)?.querySelector('[data-raw]') ?? null;

/** The last run of text at or inside a node. */
function lastRun(node: Node) {
  const inside = node instanceof Element ? [...node.querySelectorAll('[data-raw]')] : [];
  return inside.at(-1) ?? elementOf(node)?.closest('[data-raw]') ?? null;
}

/** A point between elements: the start of the run after it, or the end of the run before. */
function elementPoint(node: Element, offset: number): number | null {
  const after = node.childNodes[offset];
  const next = after ? firstRun(after) : null;
  if (next) return runStart(next);
  const before = node.childNodes[offset - 1];
  const last = before ? lastRun(before) : null;
  return last ? runStart(last) + (last.textContent ?? '').length : null;
}

/** The raw offset of a DOM point inside a laid-out text; null outside its runs of text. */
export function rawOffset(node: Node, offset: number): number | null {
  if (node.nodeType === Node.TEXT_NODE) {
    const run = node.parentElement?.closest('[data-raw]');
    return run ? runStart(run) + offset : null;
  }
  return node instanceof Element ? elementPoint(node, offset) : null;
}

/** The selection as a highlight of one field, or null when it is empty or spans fields. */
export function selectionTarget(): HighlightTarget | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  const root = fieldOf(range.startContainer);
  if (!root || fieldOf(range.endContainer) !== root) return null;
  const start = rawOffset(range.startContainer, range.startOffset);
  const end = rawOffset(range.endContainer, range.endOffset);
  const field = root.dataset['textKey'];
  if (field === undefined || start === null || end === null || end <= start) return null;
  return { field, start, end };
}

/** Where a tap left the caret in this field, as a raw offset. */
export function caretOffset(field: string): number | null {
  const selection = window.getSelection();
  const anchor = selection?.anchorNode ?? null;
  if (!selection?.isCollapsed || !anchor || fieldOf(anchor)?.dataset['textKey'] !== field)
    return null;
  return rawOffset(anchor, selection.anchorOffset);
}

/** The DOM ranges of one highlight, one per run of text it covers. */
function rangesOf(h: HighlightTarget): Range[] {
  const root = document.querySelector(`[data-text-key="${CSS.escape(h.field)}"]`);
  if (!root) return [];
  return [...root.querySelectorAll('[data-raw]')].flatMap((run) => {
    const text = run.firstChild;
    if (!(text instanceof Text)) return [];
    const base = runStart(run);
    const from = Math.max(h.start, base);
    const to = Math.min(h.end, base + text.length);
    if (to <= from) return [];
    const range = document.createRange();
    range.setStart(text, from - base);
    range.setEnd(text, to - base);
    return [range];
  });
}

/** Paints the highlights with the CSS Custom Highlight API; returns how to clear them. */
export function paintHighlights(highlights: readonly HighlightTarget[]) {
  if (!nativeHighlights()) return () => undefined;
  CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...highlights.flatMap(rangesOf)));
  return () => void CSS.highlights.delete(HIGHLIGHT_NAME);
}
