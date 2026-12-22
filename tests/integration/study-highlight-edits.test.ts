import { describe, expect, it } from 'vitest';
import { bankWith } from '../support/channels.js';
import { registeredBrowser, type createClient } from '../support/client.js';
import { useReviewSuite } from '../support/questions.js';
import { startTutor } from '../support/study.js';

// BE-16 and the highlight editor: four colours, a colour change on one highlight, and a create
// that names its own id so a retried or late request can never add a second copy.

type Browser = ReturnType<typeof createClient>;
type Listed = { id: string; field: string; start: number; end: number; color: string };
const suite = useReviewSuite({ pglite: true });
const at = (id: string, p = 0) => `/api/study/sessions/${id}/items/${p}/highlights`;
const list = async (browser: Browser, id: string) =>
  ((await browser.get(at(id))).json() as { highlights: Listed[] }).highlights;

async function session() {
  const { owner, bankId } = await bankWith(suite, 1);
  return { owner, sessionId: await startTutor(owner, bankId, 1) };
}

describe('highlight colours (BE-16)', () => {
  it('keeps yellow when no colour is given, and the colour asked otherwise', async () => {
    const { owner, sessionId } = await session();
    await owner.post(at(sessionId), { field: 'stem', start: 0, end: 4 });
    await owner.post(at(sessionId), { field: 'stem', start: 5, end: 8, color: 'blue' });
    expect((await list(owner, sessionId)).map((h) => h.color)).toEqual(['yellow', 'blue']);
  });

  it('refuses a colour outside the four', async () => {
    const { owner, sessionId } = await session();
    const bad = await owner.post(at(sessionId), { field: 'stem', start: 0, end: 4, color: 'red' });
    expect(bad.statusCode).toBe(400);
  });
});

describe('a highlight created with its own id', () => {
  it('is created once however many times the request arrives', async () => {
    const { owner, sessionId } = await session();
    const id = crypto.randomUUID();
    const body = { id, field: 'stem', start: 0, end: 4, color: 'green' };
    const codes = await Promise.all([1, 2, 3].map(() => owner.post(at(sessionId), body)));
    expect(codes.map((r) => r.statusCode)).toEqual([201, 201, 201]);
    expect(await list(owner, sessionId)).toEqual([{ ...body }]);
  });

  it('cannot take an id another account already used', async () => {
    const { owner, sessionId } = await session();
    const id = crypto.randomUUID();
    await owner.post(at(sessionId), { id, field: 'stem', start: 0, end: 4 });
    const { bankId, owner: other } = await bankWith(suite, 1);
    const theirs = await startTutor(other, bankId, 1);
    const clash = await other.post(at(theirs), { id, field: 'stem', start: 0, end: 4 });
    expect(clash.statusCode).toBe(409);
    expect(await list(other, theirs)).toEqual([]);
    expect(await list(owner, sessionId)).toHaveLength(1);
  });
});

describe('changing one highlight', () => {
  it('changes its colour and range, and nothing else', async () => {
    const { owner, sessionId } = await session();
    await owner.post(at(sessionId), { field: 'stem', start: 0, end: 4 });
    await owner.post(at(sessionId), { field: 'stem', start: 6, end: 9 });
    const [first, second] = await list(owner, sessionId);
    const changed = await owner.patch(`${at(sessionId)}/${first?.id ?? ''}`, {
      color: 'pink',
      end: 5,
    });
    expect(changed.statusCode).toBe(200);
    expect(await list(owner, sessionId)).toEqual([{ ...first, color: 'pink', end: 5 }, second]);
  });

  it('gives the neutral 404 for a removed highlight or another account', async () => {
    const { owner, sessionId } = await session();
    await owner.post(at(sessionId), { field: 'stem', start: 0, end: 4 });
    const [mine] = await list(owner, sessionId);
    const path = `${at(sessionId)}/${mine?.id ?? ''}`;
    const { browser: other } = await registeredBrowser(suite.app());
    expect((await other.patch(path, { color: 'blue' })).statusCode).toBe(404);
    await owner.delete(path);
    expect((await owner.patch(path, { color: 'blue' })).statusCode).toBe(404);
    expect(await list(owner, sessionId)).toEqual([]);
  });

  it('refuses a range beyond the text or an empty change', async () => {
    const { owner, sessionId } = await session();
    await owner.post(at(sessionId), { field: 'stem', start: 0, end: 4 });
    const [mine] = await list(owner, sessionId);
    const path = `${at(sessionId)}/${mine?.id ?? ''}`;
    expect((await owner.patch(path, { end: 99999 })).statusCode).toBe(400);
    expect((await owner.patch(path, { start: 3, end: 3 })).statusCode).toBe(400);
    expect((await owner.patch(path, {})).statusCode).toBe(400);
  });
});
