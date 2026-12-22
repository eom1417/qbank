import { describe, expect, it } from 'vitest';
import { classifyQuestions } from '../support/study-library.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, itemAt, startTutor } from '../support/study.js';
import { ownerWithBank, registeredBrowser, type createClient } from '../support/client.js';

// What the study workspace and a question's page say around a question (S-08, S-12): its topics,
// how many to choose, the questions sharing its case, the learner's attempts, and a session of
// the questions left unanswered. Each is the reader's own; nobody else's record is told.

type Browser = ReturnType<typeof createClient>;
const suite = useReviewSuite();

async function library(size: number) {
  const { owner, bankId } = await ownerWithBank(suite.app());
  const stems = Array.from({ length: size }, (_, i) => ({ stem: `Fact ${i + 1}?` }));
  return { owner, bankId, ids: await suite.seed(owner, bankId, stems) };
}

const attemptsOf = async (browser: Browser, id: string) =>
  (await browser.get(`/api/study/questions/${id}/attempts`)).json();

const finish = (browser: Browser, session: string) =>
  browser.post(`/api/study/sessions/${session}/finish`, {});

describe('what an item says of its question', () => {
  it('names its topics, the system first, and none for an unclassified one', async () => {
    const { owner, bankId, ids } = await library(2);
    await classifyQuestions(owner, ids, (at) => (at === 0 ? ['Arrhythmia', 'Cardiology'] : []));
    const session = await startTutor(owner, bankId, 2);
    const items = [await itemAt(owner, session, 0), await itemAt(owner, session, 1)];
    const topics = new Map(items.map((i) => [i.json().questionId, i.json().topics]));
    expect(topics.get(ids[0])).toEqual(['Cardiology', 'Arrhythmia']);
    expect(topics.get(ids[1])).toEqual([]);
  });

  it('says how many to choose before the answer, never which', async () => {
    const { owner, bankId, ids } = await library(1);
    await suite.app
      .db()
      .updateTable('question')
      .set({ multi_select: true, answer_letters: ['A', 'B'] })
      .where('id', '=', ids[0] as string)
      .execute();
    const item = (await itemAt(owner, await startTutor(owner, bankId, 1), 0)).json();
    expect(item).toMatchObject({ multiSelect: true, choose: 2, solution: null });
  });
});

describe('a case several questions share', () => {
  it('knows which questions of the session share its case', async () => {
    const { owner, bankId, ids } = await library(3);
    const db = suite.app.db();
    const row = await db
      .selectFrom('question')
      .select(['owner_id', 'source_id'])
      .where('id', '=', ids[0] as string)
      .executeTakeFirstOrThrow();
    const shared = await db
      .insertInto('question_case')
      .values({
        id: crypto.randomUUID(),
        text: 'A 60-year-old man…',
        created_at: new Date(),
        ...row,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    await db
      .updateTable('question')
      .set({ case_id: shared.id })
      .where('id', 'in', ids.slice(0, 2))
      .execute();
    const session = await startTutor(owner, bankId, 3);
    const items = await Promise.all(
      [0, 1, 2].map(async (at) => (await itemAt(owner, session, at)).json()),
    );
    const together = items.filter((i) => i.case !== null);
    expect(together).toHaveLength(2);
    const places = together.map((i) => i.position);
    expect(together.map((i) => i.casePositions)).toEqual([places, places]);
    expect(items.find((i) => i.case === null)?.casePositions).toEqual([]);
  });
});

describe('the learner’s attempts at a question', () => {
  it('lists each with its outcome, newest first, once it is known', async () => {
    const { owner, bankId, ids } = await library(1);
    const id = ids[0] as string;
    const right = await startTutor(owner, bankId, 1);
    expect(await attemptsOf(owner, id)).toEqual({ total: 0, attempts: [] });
    await answer(owner, right, 0, ['B']);
    const left = await startTutor(owner, bankId, 1);
    await finish(owner, left);
    const { total, attempts } = await attemptsOf(owner, id);
    expect(total).toBe(2);
    expect(
      attempts.map((a: { outcome: string; sessionId: string }) => [a.sessionId, a.outcome]),
    ).toEqual([
      [left, 'unanswered'],
      [right, 'correct'],
    ]);
    const { browser: stranger } = await registeredBrowser(suite.app());
    expect(await attemptsOf(stranger, id)).toEqual({ total: 0, attempts: [] });
    expect((await stranger.get('/api/study/questions/nope/attempts')).statusCode).toBe(404);
  });
});

describe('a session of the unanswered ones', () => {
  it('asks what was left in a finished session, until it is answered', async () => {
    const { owner, bankId } = await library(3);
    const first = await startTutor(owner, bankId, 3);
    await answer(owner, first, 0, ['B']);
    const available = async () =>
      (
        await owner.post('/api/study/preview', { scope: { bankIds: [bankId] }, kind: 'unanswered' })
      ).json().available;
    expect(await available()).toBe(0);
    await finish(owner, first);
    expect(await available()).toBe(2);
    const insights = (await owner.get('/api/analytics/insights')).json();
    expect(insights).toMatchObject({ answered: 1, shown: 3 });
    const again = await startTutor(owner, bankId, 1, 'unanswered');
    await answer(owner, again, 0, ['A']);
    expect(await available()).toBe(1);
  });
});
