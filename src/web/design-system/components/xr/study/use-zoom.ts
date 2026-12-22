import { useCallback, useState, type PointerEvent, type WheelEvent } from 'react';

export interface View {
  scale: number;
  x: number;
  y: number;
}

const MIN = 1;
const MAX = 6;
const DOUBLE_TAP_MS = 300;
const SWIPE_PX = 60;
const FIT: View = { scale: 1, x: 0, y: 0 };

const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));

/** Zoom by `factor` keeping the point (relative to the stage centre) under the finger. */
function zoomAt(view: View, factor: number, px: number, py: number): View {
  const scale = clamp(view.scale * factor);
  if (scale === MIN) return FIT;
  const k = scale / view.scale;
  return { scale, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
}

interface Gesture {
  points: Map<number, { x: number; y: number }>;
  pinch: { distance: number; view: View } | null;
  startX: number;
  lastTap: number;
}

const distance = (points: Map<number, { x: number; y: number }>) => {
  const [a, b] = [...points.values()];
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
};

type SetView = (next: View | ((view: View) => View)) => void;
type Point = { clientX: number; clientY: number; currentTarget: Element };

function centre(event: Point) {
  const box = event.currentTarget.getBoundingClientRect();
  return {
    px: event.clientX - box.left - box.width / 2,
    py: event.clientY - box.top - box.height / 2,
  };
}

/** Pointer handlers bound to one gesture record; split from the hook to keep each small. */
function pointerHandlers(g: Gesture, view: View, setView: SetView, onSwipe: (d: 1 | -1) => void) {
  const down = (event: PointerEvent<HTMLElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    g.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    g.startX = event.clientX;
    if (g.points.size === 2) g.pinch = { distance: distance(g.points), view };
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const last = g.points.get(event.pointerId);
    if (!last) return;
    g.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (g.pinch && g.points.size === 2) {
      const scale = clamp(g.pinch.view.scale * (distance(g.points) / g.pinch.distance));
      setView(scale === MIN ? FIT : { ...g.pinch.view, scale });
    } else if (view.scale > MIN) {
      setView((v) => ({ ...v, x: v.x + event.clientX - last.x, y: v.y + event.clientY - last.y }));
    }
  };
  const up = (event: PointerEvent<HTMLElement>) => {
    g.points.delete(event.pointerId);
    if (g.points.size < 2) g.pinch = null;
    if (g.points.size > 0) return;
    const dx = event.clientX - g.startX;
    if (view.scale === MIN && Math.abs(dx) > SWIPE_PX) return onSwipe(dx < 0 ? 1 : -1);
    const doubleTap = Math.abs(dx) < 10 && event.timeStamp - g.lastTap < DOUBLE_TAP_MS;
    g.lastTap = doubleTap ? 0 : event.timeStamp;
    if (!doubleTap) return;
    const { px, py } = centre(event);
    setView((v) => (v.scale > MIN ? FIT : zoomAt(v, 2.5, px, py)));
  };
  return { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };
}

/**
 * Pointer, pinch, wheel and double-tap zoom for the media viewer. One finger pans when
 * zoomed and swipes between figures when not; two fingers pinch.
 */
export function useZoom(onSwipe: (direction: 1 | -1) => void) {
  const [view, setView] = useState<View>(FIT);
  // A mutable record that lives as long as the viewer; it never triggers a render.
  const [g] = useState<Gesture>(() => ({ points: new Map(), pinch: null, startX: 0, lastTap: 0 }));
  const wheel = (event: WheelEvent<HTMLElement>) => {
    const { px, py } = centre(event);
    setView((v) => zoomAt(v, Math.exp(-event.deltaY * 0.002), px, py));
  };
  const step = useCallback((factor: number) => setView((v) => zoomAt(v, factor, 0, 0)), []);
  const fit = useCallback(() => setView(FIT), []);
  const handlers = { ...pointerHandlers(g, view, setView, onSwipe), onWheel: wheel };
  return { view, handlers, step, fit };
}
