import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Eraser, X } from '../core/icons.js';
import { useXrText } from '../i18n/text.js';
import type { HighlightPrompt } from './use-highlighter.js';
import { HIGHLIGHT_COLORS, type HighlightColor } from './model.js';
import './highlight.css';

interface Props {
  prompt: HighlightPrompt;
  /** The colour used last; offered first so one tap repeats it. */
  lastColor: HighlightColor;
  onColor(color: HighlightColor): void;
  onRemove(): void;
  /** Close without changing anything (docked toolbar only). */
  onCancel(): void;
  /** The scrolling reading column, so the docked toolbar can keep the selection visible. */
  scroller: RefObject<HTMLElement | null>;
}

/**
 * Touch screens show their own copy/look-up menu next to the selection, above any web
 * content. There the toolbar docks at the bottom of the workspace instead, clear of it.
 */
const docksAtBottom = () => matchMedia('(hover: none), (pointer: coarse)').matches;

/** The selection's current box (it may have scrolled since the prompt), else the prompt's. */
function selectionBox(prompt: HighlightPrompt): DOMRect {
  const selection = window.getSelection();
  if (prompt.target || !selection || selection.rangeCount === 0) return prompt.rect;
  return selection.getRangeAt(0).getBoundingClientRect();
}

/** Where the popover sits: above the text with a pointer; below it on touch (system menu is above). */
function place(rect: DOMRect, box: DOMRect) {
  const touch = matchMedia('(pointer: coarse)').matches;
  const gap = box.height / 4;
  const above = rect.top - box.height - gap;
  const wanted = touch || above < gap ? rect.bottom + gap : above;
  // Kept on screen even when the selected text is partly scrolled away.
  const top = Math.min(Math.max(gap, wanted), window.innerHeight - box.height - gap);
  const left = Math.min(
    Math.max(gap, rect.left + rect.width / 2 - box.width / 2),
    window.innerWidth - box.width - gap,
  );
  return { top, left };
}

/** Scrolls the reading column just enough that the docked toolbar never covers the selection. */
function keepClear(
  prompt: HighlightPrompt,
  dockTop: number,
  gap: number,
  scroller: HTMLElement | null,
) {
  const overlap = selectionBox(prompt).bottom + gap - dockTop;
  if (overlap > 0) scroller?.scrollBy({ top: overlap, behavior: 'smooth' });
}

/**
 * Directly above the workspace's action bar, wherever the browser has put it (dynamic
 * toolbars, landscape, safe areas), so it never covers navigation.
 */
function dockTop(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  const gap = box.height / 4;
  const bar = el.closest('.x-ws')?.querySelector('.x-action')?.getBoundingClientRect();
  return { top: (bar ? bar.top : window.innerHeight) - box.height - gap, gap };
}

type At = { top: number; left?: number } | null;

/** Floating beside the selection with a mouse; docked above the action bar on touch screens. */
function usePlacement(
  prompt: HighlightPrompt,
  ref: RefObject<HTMLDivElement | null>,
  scroller: RefObject<HTMLElement | null>,
) {
  const [at, setAt] = useState<At>(null);
  const [docked] = useState(docksAtBottom);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!docked) return setAt(place(prompt.rect, el.getBoundingClientRect()));
    const dock = () => setAt({ top: dockTop(el).top });
    const first = dockTop(el);
    setAt({ top: first.top });
    keepClear(prompt, first.top, first.gap, scroller.current);
    window.addEventListener('resize', dock);
    window.visualViewport?.addEventListener('resize', dock);
    return () => {
      window.removeEventListener('resize', dock);
      window.visualViewport?.removeEventListener('resize', dock);
    };
  }, [prompt, docked, ref, scroller]);
  return { docked, placement: at ?? { visibility: 'hidden' as const } };
}

interface SwatchProps {
  color: HighlightColor;
  current: boolean;
  onColor(color: HighlightColor): void;
}

function Swatch({ color, current, onColor }: SwatchProps) {
  const t = useXrText();
  const label = t('hl.apply', { color: t(`hl.${color}`) });
  return (
    <button
      type="button"
      className="x-hlpop-swatch"
      data-color={color}
      aria-pressed={current}
      aria-label={label}
      title={label}
      onClick={() => onColor(color)}
    />
  );
}

/** A compact icon button inside the toolbar (eraser, close). */
function ToolIcon(props: { label: string; kind: string; icon: typeof X; onClick(): void }) {
  const Icon = props.icon;
  return (
    <button
      type="button"
      className={`x-hlpop-tool x-hlpop-${props.kind}`}
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
    >
      <Icon className="x-icon x-icon--s" aria-hidden="true" />
    </button>
  );
}

/**
 * Colour swatches and an eraser for the current selection, or for the tapped highlight
 * (its colour shown as pressed: tap another colour to change it).
 */
export function HighlightPopover(props: Props) {
  const { prompt, lastColor, onColor, onRemove, onCancel, scroller } = props;
  const t = useXrText();
  const ref = useRef<HTMLDivElement>(null);
  const { docked, placement } = usePlacement(prompt, ref, scroller);
  const first = prompt.target?.color ?? lastColor;
  const colors = [first, ...HIGHLIGHT_COLORS.filter((c) => c !== first)];
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label={t('hl.toolbar')}
      className={docked ? 'x-hlpop x-hlpop--dock' : 'x-hlpop'}
      style={placement}
      onPointerDown={(event) => event.preventDefault()}
    >
      {colors.map((color) => (
        <Swatch
          key={color}
          color={color}
          current={color === prompt.target?.color}
          onColor={onColor}
        />
      ))}
      {prompt.canRemove && (
        <ToolIcon kind="remove" label={t('hl.remove')} icon={Eraser} onClick={onRemove} />
      )}
      {docked && <ToolIcon kind="close" label={t('common.close')} icon={X} onClick={onCancel} />}
    </div>
  );
}
