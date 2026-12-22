import { expect, test, type Page } from '@playwright/test';
import { sampleBank, signedUp } from './support-api.js';
import { bookBank, keyOf, useSyntheticBooks } from './support-books.js';
import {
  answerKeysIn,
  choose,
  chooseSaved,
  finish,
  navigator,
  next,
  onPhone,
  openSession,
  position,
  sessionResponses,
  startSession,
  submitAnswer,
} from './support-study.js';
import { percent, t, x } from './support-text.js';

// Journeys 11, 19 to 22: an exam tells nothing of the answers before it is submitted, on the
// screen or on the wire (UI-16…19, JY-08, FR-13-006); the navigator over a long session; a
// reload resumes where the learner was; the results, and the finished session read again later.

const book = useSyntheticBooks({ renal: { count: 100, topic: 'renal' } });

/** The navigator's button for question n, whatever its state. */
const cell = async (page: Page, n: number) =>
  (await navigator(page)).getByRole('listitem', {
    name: new RegExp(`^${x('nav.cell', { n })}(,|$)`),
  });

test('Exam: no answer on screen or in any response until it is submitted, then the results (JY-08)', async ({
  page,
}) => {
  await signedUp(page, 'exam');
  const bank = await sampleBank(page);
  const id = await startSession(page, [bank.id], 'exam', 3);
  const bodies = await sessionResponses(page, async () => {
    await openSession(page, 'exam', id);
    await chooseSaved(page, 'A');
    await next(page);
    await chooseSaved(page, 'B');
    await page.reload();
    await expect(position(page, 2, 3)).toBeVisible();
  });
  expect(bodies.length).toBeGreaterThan(2);
  expect(bodies.flatMap((body) => answerKeysIn(body))).toEqual([]);
  await expect(page.getByText(x('answer.correct'), { exact: true })).toHaveCount(0);
  await expect(page.getByRole('region', { name: x('expl.title') })).toHaveCount(0);

  // Once submitted, the same API tells the answers: the check above could see them.
  const after = await sessionResponses(page, () => finish(page, 'exam'));
  expect(after.flatMap((body) => answerKeysIn(body)).length).toBeGreaterThan(0);
  const rows = page.getByRole('table', { name: t('xr.results.every.caption') }).getByRole('row');
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(3).getByRole('cell').nth(2)).toHaveText(/.+/);
});

test('a 100-question exam: the navigator jumps anywhere, marks follow, a reload resumes (JY-08)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await signedUp(page, 'navigator');
  const bank = await bookBank(page, 'Renal', book('renal'));
  const id = await startSession(page, [bank.id], 'exam', 100);
  await openSession(page, 'exam', id);
  await expect(position(page, 1, 100)).toBeVisible();
  await expect(
    (await navigator(page)).getByRole('heading', { name: x('nav.range', { from: 1, to: 50 }) }),
  ).toBeVisible();
  await (await cell(page, 73)).click();
  await expect(position(page, 73, 100)).toBeVisible();
  await choose(page, 'C');
  await page.getByRole('button', { name: x('bar.mark') }).click();
  await (await cell(page, 100)).click();
  await expect(position(page, 100, 100)).toBeVisible();
  await expect(await cell(page, 73)).toHaveAccessibleName(new RegExp(x('nav.answered')));
  await expect(await cell(page, 73)).toHaveAccessibleName(new RegExp(x('nav.marked')));
  const filters = page.getByRole('radiogroup', { name: x('nav.filter') });
  await expect(filters.getByRole('radio', { name: `${x('nav.f.answered')} 1` })).toBeVisible();
  // A reload (or coming back later) opens the session where it was left.
  await page.reload();
  await expect(position(page, 100, 100)).toBeVisible();
  await (await cell(page, 73)).click();
  await expect(
    page.getByRole('radio', { name: x('answer.option', { letter: 'C' }) }),
  ).toBeChecked();
});

test('results and the session read again from history, answers as they were (JY-09)', async ({
  page,
}) => {
  await signedUp(page, 'history');
  const bank = await bookBank(page, 'Renal', book('renal'));
  await openSession(page, 'tutor', await startSession(page, [bank.id], 'tutor', 4));
  // Question n of the synthetic book is answered by its printed key: right on 1 and 2.
  for (let i = 0; i < 4; i++) {
    await expect(position(page, i + 1, 4)).toBeVisible();
    const stem = await page.locator('[data-x-field="stem"]').first().innerText();
    const n = Number(/item number (\d+)/.exec(stem)?.[1]);
    await choose(page, i < 2 ? keyOf(n) : keyOf(n + 1));
    await submitAnswer(page);
    if (i < 3) await next(page);
  }
  await finish(page, 'tutor');
  await expect(
    page.getByText(t('xr.results.score.detail', { correct: 2, total: 4 })),
  ).toBeVisible();
  await expect(
    page.getByText(t('xr.results.accuracy.detail', { correct: 2, answered: 4 })),
  ).toBeVisible();
  await page.getByRole('button', { name: t('xr.results.review.incorrect', { n: 2 }) }).click();
  // Read again, not sat again: the explanation is there, with no clock and nothing to finish.
  await expect(page.getByRole('region', { name: x('expl.title') })).toBeVisible();
  await expect(page.getByRole('timer')).toHaveCount(0);
  if (!onPhone(page))
    await expect(page.getByRole('banner').getByText(x('mode.review'))).toBeVisible();

  await page.goto('/study/history');
  const row = page.getByRole('row').filter({ hasText: percent(50) });
  await row.getByRole('link').click();
  await expect(page).toHaveURL(/\/summary$/);
  await page
    .getByRole('table', { name: t('xr.results.every.caption') })
    .getByRole('link', { name: '1', exact: true })
    .click();
  await expect(page.getByRole('region', { name: x('expl.title') })).toBeVisible();
  await expect(page.getByText(x('answer.yoursCorrect'))).toBeVisible();
});
