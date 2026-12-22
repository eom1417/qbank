import { expect, test, type Page } from '@playwright/test';
import { api, createBank, sampleBank, signedUp } from './support-api.js';
import { bookBank, useSyntheticBooks } from './support-books.js';
import { choose, finish, next, openSession, startSession, submitAnswer } from './support-study.js';
import { percent, questionsText, setChecked, t } from './support-text.js';
import { rowOf, statOf } from './support.js';

// Journeys 23 and 28: Insights tells exactly what was answered, the weekly goal follows it, and
// Home and the Smart Mix say what there is to do (UI-20, UI-21, JY-11, JY-18, M44, FR-17).

const book = useSyntheticBooks({ heart: { count: 24, topic: 'heart' } });

/** Answers this many questions of the bank on the server; returns how many were right. */
async function answerMany(page: Page, bankId: string, size: number) {
  const id = await startSession(page, [bankId], 'tutor', size);
  const path = `/api/study/sessions/${id}`;
  for (let i = 0; i < size; i++)
    await api(page, 'POST', `${path}/items/${i}/answer`, { chosen: ['A'], seconds: 5 });
  await api(page, 'POST', `${path}/finish`, {});
  return (await api<{ correct: number }>(page, 'GET', `${path}/summary`)).correct;
}

test('Insights: the figures are what was answered, by bank, and reading a question adds nothing (UI-21, JY-18)', async ({
  page,
}) => {
  await signedUp(page, 'insights');
  const bank = await sampleBank(page);
  await createBank(page, 'Empty bank');
  await openSession(page, 'tutor', await startSession(page, [bank.id], 'tutor', 3));
  await choose(page, 'A');
  await submitAnswer(page);
  await next(page);
  await choose(page, 'B');
  await submitAnswer(page);
  await finish(page, 'tutor');
  const table = page.getByRole('table', { name: t('xr.results.every.caption') });
  const right = await table.getByText(t('xr.outcome.correct'), { exact: true }).count();

  const figures = async () => {
    await page.goto('/analytics');
    await expect(statOf(page, t('xr.insights.answered'))).toContainText('2');
    await expect(statOf(page, t('xr.insights.accuracy'))).toHaveText(percent(right * 50));
    await expect(
      page.getByText(t('xr.insights.accuracy.detail', { part: right, whole: 2 })),
    ).toBeVisible();
    await expect(statOf(page, t('xr.insights.unique'))).toHaveText('2');
  };
  await figures();
  // Too few answers for a trend: it says so rather than drawing one.
  await expect(page.getByText(t('xr.insights.notEnough'), { exact: true })).toBeVisible();
  await page.getByLabel(t('xr.insights.bank')).selectOption({ label: 'Empty bank' });
  await expect(statOf(page, t('xr.insights.answered'))).toContainText('0');
  // Reading a question is not an attempt.
  await page.goto('/library/questions');
  await rowOf(page, t('xr.qb.title'), t('xr.qb.ready')).first().getByRole('link').click();
  await expect(page.getByRole('button', { name: t('xr.q.study') })).toBeVisible();
  await figures();
  // Every finished session is one click away.
  await page.getByRole('link', { name: t('xr.insights.allSessions') }).click();
  await expect(rowOf(page, t('xr.hub.history.caption'), '%')).toHaveCount(1);
});

test('Insights with enough answers: the same total in the figures and in the analysis (FR-17)', async ({
  page,
}) => {
  await signedUp(page, 'insights-many');
  const bank = await bookBank(page, 'Cardiology', book('heart'));
  const right = await answerMany(page, bank.id, 24);
  await page.goto('/analytics');
  await expect(statOf(page, t('xr.insights.answered'))).toContainText('24');
  await expect(
    page.getByText(t('xr.insights.accuracy.detail', { part: right, whole: 24 })),
  ).toBeVisible();
  await expect(page.getByText(t('xr.insights.notEnough'), { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: t('xr.insights.weak') })).toBeVisible();
  await expect(page.getByText(t('xr.insights.unclassified'), { exact: false })).toBeVisible();
});

test('the weekly goal: set in Settings, counted on Home from the answers, a bad one refused (M44)', async ({
  page,
}) => {
  await signedUp(page, 'goal');
  const bank = await sampleBank(page);
  await page.goto('/');
  await expect(page.getByText(t('xr.home.goal.none', { n: questionsText(0) }))).toBeVisible();
  await page.goto('/settings?section=goals');
  const target = page.getByLabel(t('xr.goal.target'), { exact: true });
  await target.fill('5000');
  await expect(page.getByText(t('xr.goal.target.error'))).toBeVisible();
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/api/goals/weekly') && r.request().method() === 'PUT' && r.ok(),
  );
  await target.fill('40');
  await saved;
  await page.reload();
  await expect(target).toHaveValue('40');
  await page.goto('/');
  await expect(
    page.getByText(t('xr.home.goal.of', { done: 0, target: questionsText(40) })),
  ).toBeVisible();
  await answerMany(page, bank.id, 3);
  await page.goto('/');
  await expect(
    page.getByText(t('xr.home.goal.of', { done: 3, target: questionsText(40) })),
  ).toBeVisible();
});

test('nothing due offers alternatives; the Smart Mix says what it holds and what it took (UI-20, JY-11)', async ({
  page,
}) => {
  await signedUp(page, 'plan');
  await sampleBank(page);
  await page.goto('/');
  await expect(page.getByText(t('xr.gaps6.due.none', { new: 10, weak: 0 }))).toBeVisible();
  await page.getByRole('link', { name: t('plan.alt.go') }).click();
  await setChecked(page.getByRole('checkbox', { name: 'Medicine' }));
  await setChecked(page.getByRole('radio', { name: t('xr.build.kind.smart_mix') }));
  await expect(page.getByText(t('xr.build.mix.ready', { new: 10, weak: 0, due: 0 }))).toBeVisible();
  await page.getByLabel(t('xr.build.mix.new'), { exact: true }).fill('10');
  const start = page.getByRole('button', { name: t('xr.build.start.tutor', { n: 10 }) });
  await expect(start).toBeDisabled();
  await page.getByLabel(t('xr.build.mix.new'), { exact: true }).fill('100');
  await page.getByLabel(t('xr.build.mix.weak'), { exact: true }).fill('0');
  await page.getByLabel(t('xr.build.mix.due'), { exact: true }).fill('0');
  await start.click();
  await choose(page, 'A');
  await submitAnswer(page);
  await finish(page, 'tutor');
  await expect(page.getByText(t('xr.gaps6.mix', { new: 10, weak: 0, due: 0 }))).toBeVisible();
});
