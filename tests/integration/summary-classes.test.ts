import { describe, expect, it } from 'vitest';
import { ownerWithBank, registeredBrowser, type createClient } from '../support/client.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, itemAt, startTutor } from '../support/study.js';
import { classifyQuestions } from '../support/study-library.js';

// S-14 Results: one session's accuracy by system and by main category, weakest first, with
// groups under three answers folded into "other" (DEC-08). The grouping is the one Insights
// uses (S-19). An exam still open says nothing about any group (FR-13-006).

type Browser = ReturnType<typeof createClient>;

const suite = useReviewSuite();
const app = () => suite.app();

/** Six questions: four in Cardiology (two also Arrhythmia), one in Renal, one in neither. */
async function library() {
  const { owner, bankId } = await ownerWithBank(app());
  const ids = await suite.seed(
    owner,
    bankId,
    Array.from({ length: 6 }, (_, i) => ({ stem: `Breakdown ${i + 1}?` })),
  );
  const names = [
    ['Cardiology', 'Arrhythmia'],
    ['Cardiology', 'Arrhythmia'],
    ['Cardiology'],
    ['Cardiology'],
    ['Renal'],
  ];
  const tag = await classifyQuestions(owner, ids, (at) => names[at] ?? []);
  return { owner, bankId, ids, cardiology: tag['Cardiology'] };
}

/** The question at each position of a session. */
async function questionsOf(owner: Browser, sessionId: string, size: number) {
  const ids: string[] = [];
  for (let p = 0; p < size; p++) ids.push((await itemAt(owner, sessionId, p)).json().questionId);
  return ids;
}

const rate = (part: number, whole: number) => ({
  part,
  whole,
  percent: Math.round((part / whole) * 100),
});

const summaryOf = async (owner: Browser, id: string) =>
  (await owner.get(`/api/study/sessions/${id}/summary`)).json();

describe('a session result by system and category (S-14)', () => {
  it('groups the answered questions as Insights does, weakest first', async () => {
    const { owner, bankId, ids, cardiology } = await library();
    const sessionId = await startTutor(owner, bankId, 6);
    const order = await questionsOf(owner, sessionId, 6);
    // Right: the two Arrhythmia questions and the Renal one; the rest wrong.
    const right = new Set([ids[0], ids[1], ids[4]]);
    for (const [p, id] of order.entries())
      if (id !== ids[5]) await answer(owner, sessionId, p, right.has(id) ? ['B'] : ['A']);
    const summary = await summaryOf(owner, sessionId);
    expect(summary.groupMinimum).toBe(3);
    expect(summary.systems).toEqual([
      { id: cardiology, group: 'tag', name: 'Cardiology', accuracy: rate(2, 4) },
      { id: null, group: 'other', name: null, accuracy: rate(1, 1) },
    ]);
    expect(summary.categories).toEqual([
      { id: null, group: 'unclassified', name: null, accuracy: rate(1, 3) },
      { id: null, group: 'other', name: null, accuracy: rate(2, 2) },
    ]);
  });

  it('says nothing while an exam is open, and groups it once submitted', async () => {
    const { owner, bankId } = await library();
    const body = { scope: { bankIds: [bankId] }, kind: 'random', size: 6, mode: 'exam' };
    const exam = (
      await owner.post('/api/study/sessions', { ...body, timing: { kind: 'none' } })
    ).json() as { id: string };
    for (let p = 0; p < 6; p++)
      await owner.put(`/api/study/sessions/${exam.id}/items/${p}/choice`, { chosen: ['B'] });
    const open = await summaryOf(owner, exam.id);
    expect(open).toMatchObject({ systems: [], categories: [] });
    await owner.post(`/api/study/sessions/${exam.id}/submit`, { confirm: true });
    const done = await summaryOf(owner, exam.id);
    expect(done.systems.map((g: { name: string | null }) => g.name)).toEqual(['Cardiology', null]);
  });

  it('refuses another account the summary', async () => {
    const { owner, bankId } = await library();
    const sessionId = await startTutor(owner, bankId, 6);
    const { browser: stranger } = await registeredBrowser(app());
    expect((await stranger.get(`/api/study/sessions/${sessionId}/summary`)).statusCode).toBe(404);
  });
});
