import type { Highlight } from './model.js';
import { HIGHLIGHT_COLORS } from './model.js';
import type { Span } from './highlight-ranges.js';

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

const inside = (r: DOMRect, x: number, y: number) =>
  x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

/**
 * The stored highlight drawn under a point, with its box. Hit-tests the painted ranges'
 * own line boxes, so it works the same with touch, mouse and pen and inside answer options
 * (caret-from-point APIs are unreliable on touch browsers).
 */
export function highlightAtPoint(
  root: HTMLElement,
  highlights: readonly Highlight[],
  x: number,
  y: number,
): { highlight: Highlight; rect: DOMRect } | null {
  for (const highlight of highlights) {
    const field = root.querySelector<HTMLElement>(
      `[data-x-field="${CSS.escape(highlight.field)}"]`,
    );
    const range = field ? rangeOf(field, highlight.start, highlight.end) : null;
    if (range && [...range.getClientRects()].some((r) => inside(r, x, y)))
      return { highlight, rect: range.getBoundingClientRect() };
  }
  return null;
}

/** Paints highlights with the CSS Custom Highlight API (no DOM changes, no layout shift). */
export function paintHighlights(root: HTMLElement, highlights: readonly Highlight[]) {
  if (typeof CSS === 'undefined' || !('highlights' in CSS)) return;
  for (const color of HIGHLIGHT_COLORS) {
    const ranges = highlights
      .filter((h) => h.color === color)
      .map((h) => {
        const field = root.querySelector<HTMLElement>(`[data-x-field="${CSS.escape(h.field)}"]`);
        return field ? rangeOf(field, h.start, h.end) : null;
      })
      .filter((r): r is Range => r !== null);
    CSS.highlights.set(`x-hl-${color}`, new Highlight(...ranges));
  }
}
