import { strFromU8, strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { registeredBrowser } from '../support/client.js';
import { useAiSuite } from '../support/ai-suite.js';
import { exportZip, restoreZip } from '../support/imports.js';
import { mcq } from '../support/study-library.js';

// D8: a question's exam year, apart from its book's edition year. Its owner sets and clears it
// in the question editor; it travels through export and restore, and an older export without
// it restores as unknown. Nobody else can set it.
const suite = useAiSuite();
const { app } = suite;
const EXPORT_FILE = 'qbank-export.json';

async function questionWithYear(year: number | null) {
  const { owner, bankId, ids } = await suite.bankOf([mcq('Which?')]);
  const id = ids[0] ?? '';
  const version = (await owner.get(`/api/questions/${id}`)).json().version as number;
  const saved = await owner.patch(`/api/questions/${id}`, {
    expectedVersion: version,
    examYear: year,
  });
  return { owner, bankId, id, saved };
}

const restoredYears = async (
  owner: Awaited<ReturnType<typeof questionWithYear>>['owner'],
  json: unknown,
) => {
  const bytes = zipSync({ [EXPORT_FILE]: strToU8(JSON.stringify(json)) });
  const restored = await restoreZip(app(), owner.cookie(), bytes);
  expect(restored.statusCode).toBe(201);
  const rows = await app
    .db()
    .selectFrom('question')
    .select('exam_year')
    .where('bank_id', '=', restored.json().bankId)
    .execute();
  return rows.map((row) => row.exam_year);
};

describe('the exam year of a question (D8)', () => {
  it('is set and cleared by its owner, and unknown until then', async () => {
    const { owner, id, saved } = await questionWithYear(2019);
    expect(saved.statusCode).toBe(200);
    expect(saved.json().examYear).toBe(2019);
    const version = saved.json().version as number;
    const cleared = await owner.patch(`/api/questions/${id}`, {
      expectedVersion: version,
      examYear: null,
    });
    expect(cleared.json().examYear).toBeNull();
    const fresh = await suite.bankOf([mcq('Untouched?')]);
    expect((await fresh.owner.get(`/api/questions/${fresh.ids[0]}`)).json().examYear).toBeNull();
  });

  it('refuses a year out of range and anyone but the owner', async () => {
    const { owner, id } = await questionWithYear(2019);
    const version = (await owner.get(`/api/questions/${id}`)).json().version as number;
    const bad = await owner.patch(`/api/questions/${id}`, {
      expectedVersion: version,
      examYear: 1800,
    });
    expect(bad.statusCode).toBe(400);
    const stranger = (await registeredBrowser(app())).browser;
    const theirs = await stranger.patch(`/api/questions/${id}`, {
      expectedVersion: version,
      examYear: 2001,
    });
    expect(theirs.statusCode).toBe(404);
    expect((await owner.get(`/api/questions/${id}`)).json().examYear).toBe(2019);
  });

  it('travels through export and restore; an older file without it restores as unknown', async () => {
    const { owner, bankId } = await questionWithYear(2021);
    const { files } = await exportZip(app(), owner.cookie(), bankId);
    const json = JSON.parse(strFromU8(files[EXPORT_FILE] ?? new Uint8Array()));
    expect(json.questions[0].examYear).toBe(2021);
    expect(await restoredYears(owner, json)).toEqual([2021]);
    delete json.questions[0].examYear;
    expect(await restoredYears(owner, json)).toEqual([null]);
  });
});
