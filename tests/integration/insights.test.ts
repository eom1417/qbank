import { describe, expect, it } from 'vitest';
import type { createClient } from '../support/client.js';
import { ownerWithBank, registeredBrowser } from '../support/client.js';
import { useReviewSuite } from '../support/questions.js';
import { answer, itemAt, startTutor } from '../support/study.js';
import { makeTags, tagQuestion } from '../support/study-library.js';

// S-19 Insights: the learner's own results by period and bank, the weakest systems and
// categories first (small groups fold into "other", DEC-08), and the due-for-review forecast
// from the spaced-repetition schedule (DEC-12, BE-26). Nothing is compared with anyone else.

type Browser = ReturnType<typeof createClient>;

let now = new Date('2026-12-01T10:00:00Z');
const suite = useReviewSuite({ clock: { now: () => now } });
const app = () => suite.app();

/** Answers every item of a session: right (B) for the questions `right` names, else wrong. */
async function answerAll(owner: Browser, sessionId: string, size: number, right: Set<string>) {
  for (let position = 0; position < size; position++) {
    const questionId = (await itemAt(owner, sessionId, position)).json().questionId as string;
    await answer(owner, sessionId, position, right.has(questionId) ? ['B'] : ['A']);
  }
}

/** Eight questions: six in Cardiology (three also Arrhythmia), one in Renal, one in neither. */
async function library() {
  const { owner, bankId } = await ownerWithBank(app());
  const ids = await suite.seed(
    owner,
    bankId,
    Array.from({ length: 8 }, (_, i) => ({ stem: `Insight ${i + 1}?` })),
  );
  const tag = await makeTags(owner, ['Cardiology', 'Renal', 'Arrhythmia']);
  await owner.patch(`/api/tags/${tag['Cardiology']}`, { kind: 'system' });
  await owner.patch(`/api/tags/${tag['Renal']}`, { kind: 'system' });
  await owner.patch(`/api/tags/${tag['Arrhythmia']}`, { kind: 'category' });
  for (const [at, id] of ids.entries()) {
    const names = at < 3 ? ['Cardiology', 'Arrhythmia'] : at < 6 ? ['Cardiology'] : [];
    if (at === 6) names.push('Renal');
    if (names.length)
      await tagQuestion(
        owner,
        id,
        names.map((n) => tag[n] ?? ''),
      );
  }
  return { owner, bankId, ids, cardiology: tag['Cardiology'], arrhythmia: tag['Arrhythmia'] };
}

/** First on 1 December (q4–q6 wrong), then all right on 15 December. */
async function twoWeeksOfAnswers() {
  now = new Date('2026-12-01T10:00:00Z');
  const lib = await library();
  const first = new Set(lib.ids.filter((_, at) => at < 3 || at > 5));
  await answerAll(lib.owner, await startTutor(lib.owner, lib.bankId, 8), 8, first);
  now = new Date('2026-12-15T10:00:00Z');
  return lib;
}

describe('insights by period and bank (S-19)', () => {
  it('counts answers, different questions and accuracy, and the weakest groups first', async () => {
    const { owner, bankId, ids, cardiology, arrhythmia } = await twoWeeksOfAnswers();
    await answerAll(owner, await startTutor(owner, bankId, 8), 8, new Set(ids));
    const all = (await owner.get(`/api/analytics/insights?bankId=${bankId}`)).json();
    expect(all).toMatchObject({ answered: 16, unique: 8, groupMinimum: 5 });
    expect(all.accuracy).toEqual({ part: 13, whole: 16, percent: 81 });
    expect(all.weeks.map((w: { accuracy: unknown }) => w.accuracy)).toEqual([
      { part: 5, whole: 8, percent: 63 },
      { part: 8, whole: 8, percent: 100 },
    ]);
    expect(all.systems).toEqual([
      { id: cardiology, group: 'tag', name: 'Cardiology', accuracy: rate(9, 12) },
      { id: null, group: 'other', name: null, accuracy: rate(4, 4) },
    ]);
    expect(all.categories).toEqual([
      { id: null, group: 'unclassified', name: null, accuracy: rate(7, 10) },
      { id: arrhythmia, group: 'tag', name: 'Arrhythmia', accuracy: rate(6, 6) },
    ]);
    const week = (await owner.get('/api/analytics/insights?days=7')).json();
    expect(week).toMatchObject({ answered: 8, unique: 8, accuracy: rate(8, 8) });
  });

  it('refuses a stranger, another account’s bank and an unknown period', async () => {
    const { bankId } = await ownerWithBank(app());
    const { browser: stranger } = await registeredBrowser(app());
    const insights = await stranger.get(`/api/analytics/insights?bankId=${bankId}`);
    expect(insights.statusCode).toBe(404);
    const forecast = await stranger.get(`/api/analytics/due?bankId=${bankId}&timeZone=UTC`);
    expect(forecast.statusCode).toBe(404);
    expect((await stranger.get('/api/analytics/insights?days=9')).statusCode).toBe(400);
    expect((await stranger.get('/api/analytics/due?timeZone=Mars/Base')).statusCode).toBe(400);
    const anonymous = await app().inject({ method: 'GET', url: '/api/analytics/insights' });
    expect(anonymous.statusCode).toBe(401);
  });
});

describe('due for review in the next 7 days (BE-26, DEC-12)', () => {
  it('puts overdue questions today, then each on the day the schedule brings it back', async () => {
    const { owner, bankId, ids } = await twoWeeksOfAnswers();
    const url = `/api/analytics/due?bankId=${bankId}&timeZone=Asia/Riyadh`;
    const before = (await owner.get(url)).json().days;
    expect(before[0]).toEqual({ date: '2026-12-15', due: 8 });
    await answerAll(owner, await startTutor(owner, bankId, 8), 8, new Set(ids));
    const after = (await owner.get(url)).json().days;
    expect(after.map((d: { due: number }) => d.due)).toEqual([0, 0, 3, 0, 5, 0, 0]);
    expect(after[6].date).toBe('2026-12-21');
  });

  it('reads the day in the learner’s own time zone', async () => {
    const { owner } = await ownerWithBank(app());
    now = new Date('2026-12-15T22:30:00Z');
    const days = (await owner.get('/api/analytics/due?timeZone=Asia/Riyadh')).json().days;
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({ date: '2026-12-16', due: 0 });
  });
});

function rate(part: number, whole: number) {
  return { part, whole, percent: Math.round((part / whole) * 100) };
}
