import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import { touchesHighlight, type Span } from './highlight-ranges.js';
import { highlightAtPoint, paintHighlights, spanOfSelection } from './highlight-dom.js';
import type { Highlight } from './model.js';

export interface HighlightPrompt {
  /** Where to place the popover (viewport coordinates of the text). */
  rect: DOMRect;
  span: Span;
  /** The selection touches existing highlights, or an existing one was tapped. */
  canRemove: boolean;
  /** The existing highlight that was tapped (edit or remove it); null for a new selection. */
  target: Highlight | null;
}

/** Long enough to cover the click that follows the tap's pointerup, on every browser. */
const SWALLOW_MS = 700;

const SETTLE_MS = 220;

/** Offers highlighting once a native selection inside the workspace has settled. */
function useSelectionPrompt(
  root: RefObject<HTMLElement | null>,
  highlights: readonly Highlight[],
  setPrompt: Dispatch<SetStateAction<HighlightPrompt | null>>,
) {
  useEffect(() => {
    let timer = 0;
    const onChange = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const host = root.current;
        const span = host ? spanOfSelection(host) : null;
        if (span)
          setPrompt({
            rect: span.rect,
            span,
            canRemove: touchesHighlight(highlights, span),
            target: null,
          });
        else setPrompt((p) => (p?.target ? p : null));
      }, SETTLE_MS);
    };
    document.addEventListener('selectionchange', onChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', onChange);
    };
  }, [root, highlights]);
}

/**
 * Watches native text selection inside the workspace and offers highlighting; tapping or
 * clicking an existing highlight opens its editor (colour, remove). Paints stored highlights after each render.
 */
export function useHighlighter(
  root: RefObject<HTMLElement | null>,
  highlights: readonly Highlight[],
) {
  const [prompt, setPrompt] = useState<HighlightPrompt | null>(null);

  useLayoutEffect(() => {
    if (root.current) paintHighlights(root.current, highlights);
  });

  useSelectionPrompt(root, highlights, setPrompt);

  // A tap on highlighted text edits that highlight; the click it produces must not also
  // choose or eliminate the answer option underneath.
  const swallowUntil = useRef(0);
  const onTap = useCallback(
    (event: { clientX: number; clientY: number }) => {
      const host = root.current;
      if (!host || !window.getSelection()?.isCollapsed) return;
      const hit = highlightAtPoint(host, highlights, event.clientX, event.clientY);
      if (hit) swallowUntil.current = performance.now() + SWALLOW_MS;
      const { highlight, rect } = hit ?? {};
      setPrompt(
        highlight && rect ? { rect, span: highlight, canRemove: true, target: highlight } : null,
      );
    },
    [root, highlights],
  );
  const onClickCapture = useCallback(
    (event: { preventDefault(): void; stopPropagation(): void }) => {
      if (performance.now() > swallowUntil.current) return;
      swallowUntil.current = 0;
      event.preventDefault();
      event.stopPropagation();
    },
    [],
  );

  const dismiss = useCallback(() => {
    setPrompt(null);
    window.getSelection()?.removeAllRanges();
  }, []);

  return { prompt, onTap, onClickCapture, dismiss };
}
