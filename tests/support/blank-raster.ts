import type { Raster } from '../../src/server/capabilities/sources/domain/answer-marks.js';

/** A white 600×800 page: a reader test with nothing written on the page in pen. */
export const blank: Raster = {
  width: 600,
  height: 800,
  scale: 1,
  pixels: new Uint8Array(600 * 800).fill(255),
};
