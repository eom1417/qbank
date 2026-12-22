import { useEffect, useState, type KeyboardEvent } from 'react';
import { IconButton } from '../core/Button.js';
import { Dialog } from '../core/Dialog.js';
import {
  ChevronLeft,
  ChevronRight,
  Contrast,
  Scan,
  SunMoon,
  ZoomIn,
  ZoomOut,
} from '../core/icons.js';
import { useXrText } from '../i18n/text.js';
import { Inline } from './Content.js';
import type { Media } from './model.js';
import { useZoom, type View } from './use-zoom.js';

type Zoom = ReturnType<typeof useZoom>;
type ZoomHandlers = Zoom['handlers'];
import './media.css';

interface MediaViewerProps {
  items: readonly Media[];
  /** Index of the open figure, or null when closed. */
  index: number | null;
  label(index: number): string;
  onIndex(index: number | null): void;
}

const CONTRAST = [1, 1.35, 1.7] as const;

interface ToolbarProps {
  percent: number;
  invert: boolean;
  contrast: number;
  count: number;
  onZoom(factor: number): void;
  onFit(): void;
  onInvert(): void;
  onContrast(): void;
  onMove(step: 1 | -1): void;
}

function ZoomTools(props: ToolbarProps) {
  const t = useXrText();
  return (
    <>
      <IconButton
        icon={ZoomOut}
        label={t('media.zoomOut')}
        shortcut="−"
        onClick={() => props.onZoom(1 / 1.5)}
      />
      <span className="x-mv-level x-tnum" aria-live="polite">
        {props.percent}%
      </span>
      <IconButton
        icon={ZoomIn}
        label={t('media.zoomIn')}
        shortcut="+"
        onClick={() => props.onZoom(1.5)}
      />
      <IconButton icon={Scan} label={t('media.fit')} shortcut="0" onClick={props.onFit} />
    </>
  );
}

function Toolbar(props: ToolbarProps) {
  const t = useXrText();
  const contrastLabel = t('media.contrast', { n: props.contrast + 1 });
  return (
    <div className="x-mv-tools" role="toolbar" aria-label={t('media.tools')}>
      <ZoomTools {...props} />
      <span className="x-mv-sep" aria-hidden="true" />
      <IconButton
        icon={SunMoon}
        label={t('media.invert')}
        shortcut="I"
        pressed={props.invert}
        onClick={props.onInvert}
      />
      <IconButton
        icon={Contrast}
        label={contrastLabel}
        pressed={props.contrast > 0}
        onClick={props.onContrast}
      />
      {props.count > 1 && <span className="x-mv-sep" aria-hidden="true" />}
      {props.count > 1 && (
        <IconButton
          icon={ChevronLeft}
          className="x-dir"
          label={t('media.previous')}
          onClick={() => props.onMove(-1)}
        />
      )}
      {props.count > 1 && (
        <IconButton
          icon={ChevronRight}
          className="x-dir"
          label={t('media.next')}
          onClick={() => props.onMove(1)}
        />
      )}
    </div>
  );
}

function Stage(props: {
  media: Media;
  view: View;
  invert: boolean;
  contrast: number;
  handlers: ZoomHandlers;
}) {
  const { view: v, invert } = props;
  const look = {
    transform: `translate(${v.x}px, ${v.y}px) scale(${v.scale})`,
    filter: `${invert ? 'invert(1) ' : ''}contrast(${CONTRAST[props.contrast] ?? 1})`,
  };
  return (
    <div className="x-mv-stage" {...props.handlers} data-zoomed={v.scale > 1 ? true : undefined}>
      <img
        src={props.media.src}
        alt={props.media.alt}
        draggable={false}
        className="x-mv-img"
        style={look}
      />
    </div>
  );
}

function viewerKeys(zoom: Zoom, move: (step: 1 | -1) => void, toggleInvert: () => void) {
  return (event: KeyboardEvent) => {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const actions: Record<string, () => void> = {
      '+': () => zoom.step(1.5),
      '=': () => zoom.step(1.5),
      '-': () => zoom.step(1 / 1.5),
      '0': zoom.fit,
      i: toggleInvert,
      ArrowRight: () => move(rtl ? -1 : 1),
      ArrowLeft: () => move(rtl ? 1 : -1),
    };
    actions[event.key]?.();
  };
}

/**
 * One viewer for every figure: zoom, pinch, pan, double-tap, wheel, keyboard, invert and
 * contrast, gallery with captions. Images are shown at their stored resolution.
 */
export function MediaViewer({ items, index, label, onIndex }: MediaViewerProps) {
  const t = useXrText();
  const [invert, setInvert] = useState(false);
  const [contrast, setContrast] = useState(0);
  const count = items.length;
  const move = (step: 1 | -1) => index !== null && onIndex((index + step + count) % count);
  const zoom = useZoom(move);
  const { fit } = zoom;
  useEffect(() => fit(), [index, fit]);
  const media = index !== null ? items[index] : undefined;
  const onKey = viewerKeys(zoom, move, () => setInvert((on) => !on));
  const v = zoom.view;
  return (
    <Dialog
      open={index !== null}
      onClose={() => onIndex(null)}
      title={media && index !== null ? label(index) : t('media.title')}
      closeLabel={t('common.close')}
      variant="full"
    >
      {media && index !== null && (
        <div className="x-mv" onKeyDown={onKey}>
          <Stage
            // A picture without its own description is still named, never hidden as decoration.
            media={{ ...media, alt: media.alt || label(index) }}
            view={v}
            invert={invert}
            contrast={contrast}
            handlers={zoom.handlers}
          />
          <Toolbar
            percent={Math.round(v.scale * 100)}
            invert={invert}
            contrast={contrast}
            count={count}
            onZoom={zoom.step}
            onFit={fit}
            onInvert={() => setInvert(!invert)}
            onContrast={() => setContrast((contrast + 1) % CONTRAST.length)}
            onMove={move}
          />
          <p className="x-mv-caption">
            <span className="x-mv-count x-tnum">{label(index)}</span>{' '}
            <Inline text={media.caption} />
          </p>
        </div>
      )}
    </Dialog>
  );
}
