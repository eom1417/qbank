import { availableParallelism } from 'node:os';
import { runTool } from './run-tool.js';

// The one entry to Tesseract (A1). Every reading of the process goes through it: pages, pictures
// and their second readings, of every import worker.

/** Tesseract runs side by side in the whole process, never more than the machine has cores. */
export const OCR_SLOTS = Math.max(1, Math.min(4, availableParallelism()));

/**
 * One thread each: with several, Tesseract's threads fight over the cores (a page of 2 s took
 * minutes), runs hit their time limit, and the same file read differently from run to run.
 * `version` changes with anything that changes what a page reads as; an import keeps both.
 */
export const OCR_SETTINGS = { version: 2, threads: 1 } as const;
const ONE_THREAD = [`OMP_THREAD_LIMIT=${OCR_SETTINGS.threads}`, 'tesseract'];

let free = OCR_SLOTS;
const waiting: (() => void)[] = [];

/** Takes a free slot, or waits for one in order. */
function takeSlot(): Promise<void> {
  if (free > 0) {
    free -= 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => waiting.push(resolve));
}

/** Hands the slot to the next in line, or frees it. */
function giveSlot(): void {
  const next = waiting.shift();
  if (next) next();
  else free += 1;
}

/** Runs Tesseract once a slot is free; its time limit counts from its own start. */
export async function runTesseract(args: readonly string[], timeoutMs: number): Promise<Buffer> {
  await takeSlot();
  try {
    return await runTool('env', [...ONE_THREAD, ...args], timeoutMs);
  } finally {
    giveSlot();
  }
}
