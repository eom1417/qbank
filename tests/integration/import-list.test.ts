import { describe, expect, it } from 'vitest';
import { ownerWithBank, registeredBrowser } from '../support/client.js';
import { runImports, uploadFile, useImportSuite } from '../support/imports.js';

const { app, fixtures } = useImportSuite();

// BE-22: the import center's queue lists every import of the account, running or ended, from
// what the server keeps, so it is there again after a reload.
describe("the account's imports (BE-22)", () => {
  it('lists waiting and ended imports, newest first, with their real stage and counts', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    expect((await owner.get('/api/imports')).json()).toEqual({ imports: [] });
    const first = (await uploadFile(app(), owner.cookie(), bankId, fixtures().english)).json();
    const waiting = (await owner.get('/api/imports')).json().imports;
    expect(waiting).toHaveLength(1);
    expect(waiting[0]).toMatchObject({ id: first.id, stage: 'queued', queuePosition: 0 });
    await runImports(app());
    const second = (await uploadFile(app(), owner.cookie(), bankId, fixtures().arabic)).json();
    const listed = (await owner.get('/api/imports')).json().imports;
    expect(listed.map((job: { id: string }) => job.id)).toEqual([second.id, first.id]);
    const ended = listed[1];
    expect(ended.stage).not.toBe('queued');
    expect(ended.finishedAt).not.toBeNull();
    expect(ended.questionsFound).toBeGreaterThan(0);
  });

  it("never shows another account's imports and needs a session", async () => {
    const { owner, bankId } = await ownerWithBank(app());
    await uploadFile(app(), owner.cookie(), bankId, fixtures().english);
    const { browser: stranger } = await registeredBrowser(app());
    expect((await stranger.get('/api/imports')).json()).toEqual({ imports: [] });
    const anonymous = await app().inject({ method: 'GET', url: '/api/imports' });
    expect(anonymous.statusCode).toBe(401);
  });
});
