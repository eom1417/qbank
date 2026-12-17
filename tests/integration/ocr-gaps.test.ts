import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readScan } from '../../src/server/capabilities/sources/adapters/readers.js';
import { readRegion } from '../../src/server/capabilities/sources/adapters/region-image.js';
import { runTool } from '../../src/server/capabilities/sources/adapters/run-tool.js';
import { useFakeTesseract } from '../support/fake-tesseract.js';

// A1: a reading that failed or ran out of time is said on what was read; nothing it did read is
// thrown away. The page is real; only Tesseract is the test's own.

const { world, script } = useFakeTesseract();
const BOX = { x0: 40, y0: 40, x1: 300, y1: 160 };
const row = (text: string) => `5\\t1\\t1\\t1\\t1\\t1\\t10\\t10\\t40\\t12\\t90\\t${text}`;
const says = (text: string) => `printf 'header\\n${row(text)}\\n'`;
/** Logs each run, then does `first` on the first and `then` on the later ones. */
const runs = (first: string, then: string) =>
  script(
    `echo run >> ${world.log}; if [ $(wc -l < ${world.log}) = 1 ]; then ${first}; else ${then}; fi`,
  );
const count = async () => (await readFile(world.log, 'utf8')).trim().split('\n').length;

let dir = '';
let pdf = '';
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'qbank-gaps-'));
  pdf = join(dir, 'page.pdf');
  await runTool('mutool', ['create', '-o', pdf, 'tests/fixtures/extraction/sample-page.txt']);
});
afterAll(() => rm(dir, { recursive: true, force: true }));

describe('a picture OCR could not finish (A1)', () => {
  it('is unreadable when both tries run out of time', async () => {
    await runs('sleep 30', 'sleep 30');
    const started = Date.now();
    const read = await readRegion(pdf, 1, BOX, undefined, 300);
    expect(read).toMatchObject({ unreadable: true, ocr: { words: [] } });
    expect(await count()).toBe(2);
    expect(Date.now() - started).toBeLessThan(10_000);
  }, 20_000);

  it('is reduced when only the coarser try succeeds', async () => {
    await runs('exit 1', says('coarse'));
    const read = await readRegion(pdf, 1, BOX);
    expect(read).toMatchObject({ unreadable: false, reduced: true });
    expect(read.ocr.words.map((word) => word.text)).toEqual(['coarse']);
  });

  it('keeps the first reading, as reduced, when the sharper one it needed fails', async () => {
    await runs(says('first'), 'exit 1');
    const read = await readRegion(pdf, 1, BOX, { wanted: () => true, score: () => 1 });
    expect(read).toMatchObject({ unreadable: false, reduced: true });
    expect(read.ocr.words.map((word) => word.text)).toEqual(['first']);
  });

  it('says nothing about a reading that finished', async () => {
    await script(says('whole'));
    expect(await readRegion(pdf, 1, BOX)).toMatchObject({ unreadable: false, reduced: false });
  });
});

describe('a scanned page OCR could not finish (A1)', () => {
  it('keeps a weak page’s first words when the sharper reading fails, and says so', async () => {
    await runs(says('weak'), 'exit 1');
    const page = await readScan(pdf, 1, 'en');
    expect(page.words.map((word) => word.text)).toEqual(['weak']);
    expect(page.ocrGap).toBe('reduced');
  });

  it('keeps the first reading of an Arabic page when reading it again fails', async () => {
    await runs(says('سؤال'), 'exit 1');
    const page = await readScan(pdf, 1, 'auto');
    expect(page.words).toHaveLength(1);
    expect(page.ocrGap).toBe('reduced');
  });
});
