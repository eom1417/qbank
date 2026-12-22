import { describe, expect, it } from 'vitest';
import { ownerWithBank, registeredBrowser, type createClient } from '../support/client.js';
import { useAiSuite } from '../support/ai-suite.js';
import { acceptInvite } from '../support/invites.js';
import { mcq, seedBooks } from '../support/study-library.js';

// BE-23 (S-20, M43): an owner may invite a person to some book editions of a bank only. The
// learner then sees, previews and draws from the books of those years only; no years means the
// whole bank. Enforced on the server for every request, whatever the learner sends.
const suite = useAiSuite();
const { app } = suite;
type Browser = ReturnType<typeof createClient>;

async function world(years?: number[]) {
  const { owner, bankId } = await ownerWithBank(app());
  const books = await seedBooks(suite, owner, bankId, {
    'PREP 2022': { year: 2022, questions: [mcq('A 2022?'), mcq('B 2022?')] },
    'PREP 2023': { year: 2023, questions: [mcq('A 2023?')] },
    Notes: { year: null, questions: [mcq('Undated?')] },
  });
  const { browser: learner, payload } = await registeredBrowser(app());
  const sent = await owner.post('/api/study/invites', {
    email: payload.email,
    bankIds: [bankId],
    ...(years ? { years } : {}),
  });
  expect(sent.statusCode).toBe(201);
  const { id, code } = sent.json() as { id: string; code: string };
  return { owner, bankId, books, learner, inviteId: id, code };
}

const available = async (browser: Browser, bankId: string, scope: object = {}) => {
  const answer = await browser.post('/api/study/preview', {
    scope: { bankIds: [bankId], ...scope },
    kind: 'random',
  });
  expect(answer.statusCode).toBe(200);
  return answer.json().available as number;
};

describe('inviting to some book editions (BE-23)', () => {
  it('lets the learner study only the books of the invited years', async () => {
    const w = await world([2022]);
    expect((await acceptInvite(w.learner, w.inviteId, w.code)).statusCode).toBe(204);
    const sent = (await w.owner.get('/api/study/invites')).json().sent as { years: number[] }[];
    expect(sent[0]?.years).toEqual([2022]);
    expect(await available(w.learner, w.bankId)).toBe(2);
    expect(await available(w.owner, w.bankId)).toBe(4);
    const books = await w.learner.post('/api/study/books', { bankIds: [w.bankId] });
    expect((books.json().books as { fileName: string }[]).map((b) => b.fileName)).toEqual([
      'PREP 2022.pdf',
    ]);
    const facets = await w.learner.post('/api/study/facets', { scope: { bankIds: [w.bankId] } });
    expect(facets.json().untagged).toBe(2);
  });

  it('refuses a book of another year even when the learner names it', async () => {
    const w = await world([2022]);
    await acceptInvite(w.learner, w.inviteId, w.code);
    const other = w.books['PREP 2023']?.sourceId ?? '';
    expect(await available(w.learner, w.bankId, { sourceIds: [other] })).toBe(0);
    const start = await w.learner.post('/api/study/sessions', {
      scope: { bankIds: [w.bankId], sourceIds: [other] },
      kind: 'random',
      size: 1,
      mode: 'tutor',
    });
    expect(start.json().error).toMatchObject({
      code: 'not_enough_questions',
      fields: { available: '0' },
    });
  });
});

describe('an invitation for the whole bank, and the refusals (BE-23)', () => {
  it('keeps the whole bank open when no year is chosen', async () => {
    const w = await world();
    await acceptInvite(w.learner, w.inviteId, w.code);
    expect(await available(w.learner, w.bankId)).toBe(4);
    const sent = (await w.owner.get('/api/study/invites')).json().sent as { years: number[] }[];
    expect(sent[0]?.years).toEqual([]);
  });

  it('refuses invalid years and still ends access on revocation', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const bad = await owner.post('/api/study/invites', {
      email: 'someone@example.test',
      bankIds: [bankId],
      years: [12],
    });
    expect(bad.statusCode).toBe(400);
    const w = await world([2023]);
    await acceptInvite(w.learner, w.inviteId, w.code);
    expect(await available(w.learner, w.bankId)).toBe(1);
    await w.owner.post(`/api/study/invites/${w.inviteId}/revoke`);
    const after = await w.learner.post('/api/study/preview', {
      scope: { bankIds: [w.bankId] },
      kind: 'random',
    });
    expect(after.statusCode).toBe(404);
  });
});
