import { describe, expect, it } from 'vitest';
import {
  isTap,
  nearestHit,
} from '../../../src/web/design-system/components/xr/study/highlight-hit.js';

const box = (left: number, top: number, width = 100, height = 20) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe('finding the highlight under a finger', () => {
  const boxes = [
    { id: 'a', rects: [box(10, 100)] },
    { id: 'b', rects: [box(10, 160)] },
  ];

  it('takes the highlight the point is inside', () => {
    expect(nearestHit(boxes, 50, 110, 12)).toBe('a');
  });

  it('accepts a finger that lands a few pixels off the line', () => {
    expect(nearestHit(boxes, 50, 126, 12)).toBe('a');
    expect(nearestHit(boxes, 115, 110, 12)).toBe('a');
  });

  it('picks the closer of two nearby highlights', () => {
    expect(nearestHit(boxes, 50, 150, 12)).toBe('b');
  });

  it('ignores points outside the tolerance', () => {
    expect(nearestHit(boxes, 50, 140, 12)).toBeNull();
    expect(nearestHit(boxes, 50, 126, 0)).toBeNull();
  });
});

describe('telling a tap from a drag or a long press', () => {
  const down = { x: 10, y: 10, time: 0 };

  it('is a tap when the finger barely moves and lifts quickly', () => {
    expect(isTap(down, { x: 14, y: 13, time: 180 })).toBe(true);
  });

  it('is not a tap after a drag (a selection) or a long press', () => {
    expect(isTap(down, { x: 60, y: 10, time: 180 })).toBe(false);
    expect(isTap(down, { x: 10, y: 10, time: 900 })).toBe(false);
    expect(isTap(null, { x: 10, y: 10, time: 100 })).toBe(false);
  });
});
