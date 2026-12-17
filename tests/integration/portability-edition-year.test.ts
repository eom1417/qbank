import { strFromU8, strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { ownerWithBank, type createClient } from '../support/client.js';
import {
  exportZip,
  restoreZip,
  runImports,
  uploadFile,
  useImportSuite,
} from '../support/imports.js';

const { app, fixtures } = useImportSuite();
type Browser = ReturnType<typeof createClient>;

const EXPORT_FILE = 'qbank-export.json';

async function sourcesOf(owner: Browser, bankId: string) {
  const list = await owner.get(`/api/banks/${bankId}/sources`);
  return list.json().sources as { id: string; fileName: string; editionYear: number | null }[];
}

/** An imported book whose year the owner corrected to 2019, exported as it is now. */
async function exportedWithYear() {
  const { owner, bankId } = await ownerWithBank(app());
  await uploadFile(app(), owner.cookie(), bankId, fixtures().arabic);
  await runImports(app());
  const [book] = await sourcesOf(owner, bankId);
  const saved = await owner.patch(`/api/sources/${book?.id}`, { editionYear: 2019 });
  expect(saved.statusCode).toBe(204);
  const { files } = await exportZip(app(), owner.cookie(), bankId);
  return { owner, json: JSON.parse(strFromU8(files[EXPORT_FILE] ?? new Uint8Array())) };
}

async function restoredYears(owner: Browser, json: unknown) {
  const bytes = zipSync({ [EXPORT_FILE]: strToU8(JSON.stringify(json)) });
  const restored = await restoreZip(app(), owner.cookie(), bytes);
  expect(restored.statusCode).toBe(201);
  return (await sourcesOf(owner, restored.json().bankId)).map((s) => s.editionYear);
}

describe('an edition year through export and restore (M42 review A)', () => {
  it('keeps the year the owner corrected', async () => {
    const { owner, json } = await exportedWithYear();
    expect(json.sources[0].editionYear).toBe(2019);
    expect(await restoredYears(owner, json)).toEqual([2019]);
  });

  it('keeps a year the owner cleared, even when the file name holds one', async () => {
    const { owner, json } = await exportedWithYear();
    json.sources[0] = { ...json.sources[0], fileName: 'Board review 2021.pdf', editionYear: null };
    expect(await restoredYears(owner, json)).toEqual([null]);
  });

  it('reads an older export without a year from its file name, as before', async () => {
    const { owner, json } = await exportedWithYear();
    json.sources[0] = { ...json.sources[0], fileName: 'Board review 2021.pdf' };
    delete json.sources[0].editionYear;
    expect(await restoredYears(owner, json)).toEqual([2021]);
  });
});
