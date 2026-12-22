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
import {
  highlightAtPoint,
  paintHighlights,
  spanOfSelection,
  type PaintedRanges,
} from './highlight-dom.js';
import { isTap, type PointerMark } from './highlight-hit.js';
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

/**
 * Offers highlighting once a native selection inside the workspace has settled. Highlights that
 * load or finish saving meanwhile must not cancel the offer, so they are read when it settles.
 */
function useSelectionPrompt(
  root: RefObject<HTMLElement | null>,
  highlights: readonly Highlight[],
  setPrompt: Dispatch<SetStateAction<HighlightPrompt | null>>,
) {
  const latest = useRef(highlights);
  useLayoutEffect(() => {
    latest.current = highlights;
  }, [highlights]);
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
            canRemove: touchesHighlight(latest.current, span),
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
  }, [root, setPrompt]);
}

/** How far a finger may land from a highlight and still pick it; a mouse must be on it. */
const TOUCH_SLOP = 14;
const MOUSE_SLOP = 2;

type PointerInfo = { clientX: number; clientY: number; pointerType: string; timeStamp: number };

/**
 * Repaints only when the highlights, the active one or the text on screen change (a revealed
 * explanation, an expanded case), never on unrelated re-renders.
 */
function usePainting(
  root: RefObject<HTMLElement | null>,
  highlights: readonly Highlight[],
  active: string | null,
) {
  const painted = useRef<PaintedRanges>(new Map());
  useLayoutEffect(() => {
    const host = root.current;
    if (!host) return;
    const paint = () => {
      painted.current = paintHighlights(host, highlights, active);
    };
    paint();
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    });
    observer.observe(host, { childList: true, subtree: true, characterData: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [root, highlights, active]);
  return painted;
}

/**
 * A tap on highlighted text opens that highlight's editor at once, even while the system is
 * still showing a previous selection (iOS clears it only after the tap). The click the tap
 * produces must not also choose or eliminate the answer option underneath.
 */
function useTaps(
  painted: RefObject<PaintedRanges>,
  setPrompt: Dispatch<SetStateAction<HighlightPrompt | null>>,
) {
  const down = useRef<PointerMark | null>(null);
  const swallowUntil = useRef(0);
  const onPointerDown = useCallback((e: PointerInfo) => {
    down.current = { x: e.clientX, y: e.clientY, time: e.timeStamp };
  }, []);
  const onTap = useCallback(
    (e: PointerInfo) => {
      const up = { x: e.clientX, y: e.clientY, time: e.timeStamp };
      if (!isTap(down.current, up)) return;
      const slop = e.pointerType === 'mouse' ? MOUSE_SLOP : TOUCH_SLOP;
      const hit = highlightAtPoint(painted.current, up.x, up.y, slop);
      if (!hit) return setPrompt((p) => (window.getSelection()?.isCollapsed ? null : p));
      swallowUntil.current = performance.now() + SWALLOW_MS;
      window.getSelection()?.removeAllRanges();
      setPrompt({ rect: hit.rect, span: hit.highlight, canRemove: true, target: hit.highlight });
    },
    [painted, setPrompt],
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
  return { onPointerDown, onTap, onClickCapture };
}

/**
 * Watches native text selection inside the workspace and offers highlighting; tapping or
 * clicking an existing highlight opens its editor (colour, remove).
 */
export function useHighlighter(
  root: RefObject<HTMLElement | null>,
  highlights: readonly Highlight[],
) {
  const [prompt, setPrompt] = useState<HighlightPrompt | null>(null);
  const painted = usePainting(root, highlights, prompt?.target?.id ?? null);
  useSelectionPrompt(root, highlights, setPrompt);
  const taps = useTaps(painted, setPrompt);
  const dismiss = useCallback(() => {
    setPrompt(null);
    window.getSelection()?.removeAllRanges();
  }, []);
  return { prompt, ...taps, dismiss };
}
