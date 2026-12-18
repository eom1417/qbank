import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import {
  OCR_SLOTS,
  runTesseract,
} from '../../../src/server/capabilities/sources/adapters/ocr-tool.js';
import { useFakeTesseract } from '../../support/fake-tesseract.js';

// A1: every Tesseract of the process goes through one entry: one thread each, a few at a time,
// and a run over its time limit is killed for good, its time counted from its own start.

const { world, script: fake } = useFakeTesseract();

describe('the one Tesseract entry (A1)', () => {
  it('always reads with one thread, whatever the process was started with', async () => {
    await fake('echo "threads=$OMP_THREAD_LIMIT args=$*"');
    const before = process.env.OMP_THREAD_LIMIT;
    delete process.env.OMP_THREAD_LIMIT;
    const out = await runTesseract(['page.pgm', 'stdout', 'tsv'], 5_000);
    if (before !== undefined) process.env.OMP_THREAD_LIMIT = before;
    expect(out.toString()).toBe('threads=1 args=page.pgm stdout tsv\n');
  });

  it('never runs more than its slots at once, however many callers there are', async () => {
    await fake(`echo start >> ${world.log}; sleep 0.1; echo end >> ${world.log}`);
    await Promise.all(Array.from({ length: OCR_SLOTS * 3 }, () => runTesseract([], 10_000)));
    const events = (await readFile(world.log, 'utf8')).trim().split('\n');
    let running = 0;
    let most = 0;
    for (const event of events) {
      running += event === 'start' ? 1 : -1;
      most = Math.max(most, running);
    }
    expect(events).toHaveLength(OCR_SLOTS * 6);
    expect(most).toBeLessThanOrEqual(OCR_SLOTS);
  });

  it('counts the time limit from the start of the run, not from the wait for a slot', async () => {
    await fake('sleep 0.4');
    const runs = Array.from({ length: OCR_SLOTS * 3 }, () => runTesseract([], 900));
    await expect(Promise.all(runs)).resolves.toHaveLength(OCR_SLOTS * 3);
  });

  it('kills a run that ignores the polite signal, and gives its slot back', async () => {
    await fake(`trap '' TERM; echo $$ > ${world.log}; while :; do :; done`);
    await expect(runTesseract([], 300)).rejects.toThrow();
    const pid = Number(await readFile(world.log, 'utf8'));
    expect(() => process.kill(pid, 0)).toThrow();
    await fake('echo free');
    const next = Array.from({ length: OCR_SLOTS }, () => runTesseract([], 5_000));
    expect((await Promise.all(next)).map(String)).toEqual(next.map(() => 'free\n'));
  }, 10_000);
});
