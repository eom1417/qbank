import type { Highlight } from './model.js';
import { HIGHLIGHT_COLORS } from './model.js';
import type { Span } from './highlight-ranges.js';
import { nearestHit } from './highlight-hit.js';

/** The highlightable field (case, stem, option, explanation) holding a node. */
function fieldElement(node: Node | null): HTMLElement | null {
  const element = node instanceof HTMLElement ? node : node?.parentElement;
  return element?.closest<HTMLElement>('[data-x-field]') ?? null;
}

function textNodes(container: HTMLElement): Text[] {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  return nodes;
}

/** Character offset of a DOM point inside a field's text. */
function offsetIn(container: HTMLElement, node: Node, offset: number): number {
  const before = document.createRange();
  before.selectNodeContents(container);
  before.setEnd(node, offset);
  return before.toString().length;
}

/** The selection as a span of one field, or null when it crosses fields or is empty. */
export function spanOfSelection(root: HTMLElement): (Span & { rect: DOMRect }) | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  const field = fieldElement(range.startContainer);
  if (!field || field !== fieldElement(range.endContainer) || !root.contains(field)) return null;
  const start = offsetIn(field, range.startContainer, range.startOffset);
  const end = offsetIn(field, range.endContainer, range.endOffset);
  if (end <= start || !range.toString().trim()) return null;
  return { field: field.dataset['xField'] ?? '', start, end, rect: range.getBoundingClientRect() };
}

/** A DOM range for a stored span, or null when the text no longer has it. */
function rangeOf(container: HTMLElement, start: number, end: number): Range | null {
  const range = document.createRange();
  let seen = 0;
  let begun = false;
  for (const node of textNodes(container)) {
    const length = node.data.length;
    if (!begun && start <= seen + length) {
      range.setStart(node, start - seen);
      begun = true;
    }
    if (begun && end <= seen + length) {
      range.setEnd(node, end - seen);
      return range;
    }
    seen += length;
  }
  return null;
}

/** Each painted highlight's live range, by id: the hit test reads these instead of walking text. */
export type PaintedRanges = Map<string, { highlight: Highlight; range: Range }>;

/** Ranges for the stored highlights whose text is on screen. */
function rangesOf(root: HTMLElement, highlights: readonly Highlight[]): PaintedRanges {
  const fields = new Map<string, HTMLElement | null>();
  const painted: PaintedRanges = new Map();
  for (const h of highlights) {
    if (!fields.has(h.field))
      fields.set(
        h.field,
        root.querySelector<HTMLElement>(`[data-x-field="${CSS.escape(h.field)}"]`),
      );
    const field = fields.get(h.field);
    const range = field ? rangeOf(field, h.start, h.end) : null;
    if (range) painted.set(h.id, { highlight: h, range });
  }
  return painted;
}

/**
 * The painted highlight nearest a point within `slop` pixels (a fingertip lands a little off
 * the text), with its box. Works the same inside answer options.
 */
export function highlightAtPoint(painted: PaintedRanges, x: number, y: number, slop: number) {
  const boxes = [...painted].map(([id, p]) => ({ id, rects: [...p.range.getClientRects()] }));
  const id = nearestHit(boxes, x, y, slop);
  const hit = id === null ? undefined : painted.get(id);
  return hit ? { highlight: hit.highlight, rect: hit.range.getBoundingClientRect() } : null;
}

const supported = () => typeof CSS !== 'undefined' && 'highlights' in CSS;

/**
 * Paints highlights with the CSS Custom Highlight API (no DOM changes, no layout shift) and
 * returns their ranges. `active` is the one being edited, drawn with an extra underline.
 */
export function paintHighlights(
  root: HTMLElement,
  highlights: readonly Highlight[],
  active: string | null,
): PaintedRanges {
  const painted = rangesOf(root, highlights);
  if (!supported()) return painted;
  for (const color of HIGHLIGHT_COLORS) {
    const ranges = [...painted.values()].filter((p) => p.highlight.color === color);
    CSS.highlights.set(`x-hl-${color}`, new Highlight(...ranges.map((p) => p.range)));
  }
  const on = active ? painted.get(active)?.range : undefined;
  CSS.highlights.set('x-hl-active', on ? new Highlight(on) : new Highlight());
  return painted;
}
