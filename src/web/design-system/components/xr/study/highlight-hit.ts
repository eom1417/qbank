/**
 * Pure geometry for picking a highlight with a finger or a mouse. A fingertip lands a few
 * pixels away from the text it means, so touch uses a tolerance; the nearest highlight wins.
 */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface HitBoxes {
  id: string;
  rects: readonly Box[];
}

/** Distance from a point to a box (0 inside). */
const distance = (r: Box, x: number, y: number) =>
  Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));

/** The id of the highlight nearest the point within `slop` pixels, or null. */
export function nearestHit(list: readonly HitBoxes[], x: number, y: number, slop: number) {
  let best: { id: string; d: number } | null = null;
  for (const item of list)
    for (const r of item.rects) {
      const d = distance(r, x, y);
      if (d <= slop && (!best || d < best.d)) best = { id: item.id, d };
    }
  return best?.id ?? null;
}

export interface PointerMark {
  x: number;
  y: number;
  time: number;
}

/** Farthest a finger may drift and still count as a tap, and the longest a tap lasts. */
const TAP_MOVE = 10;
const TAP_MS = 500;

/** A tap: barely moved and lifted quickly (a drag selects text, a long press opens the menu). */
export const isTap = (down: PointerMark | null, up: PointerMark) =>
  down !== null &&
  Math.hypot(up.x - down.x, up.y - down.y) <= TAP_MOVE &&
  up.time - down.time <= TAP_MS;
