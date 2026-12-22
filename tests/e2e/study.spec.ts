import { expect, test } from '@playwright/test';
import { sampleBank, signedUp } from './support-api.js';
import { bookBank, useSyntheticBooks } from './support-books.js';
import {
  choose,
  finish,
  next,
  openSession,
  position,
  startSession,
  submitAnswer,
  onPhone,
} from './support-study.js';
import { questionsText, setChecked, t, x } from './support-text.js';

// Journeys 9 and 10: the setup counts what the server has ready, and a Tutor session shows the
// answer only once one is sent (UI-13…15, JY-07, FR-12-003).

const book = useSyntheticBooks({ liver: { count: 12, topic: 'liver' } });

test('study setup: the counts come from the server and follow every choice (FR-11, UI-13)', async ({
  page,
}) => {
  await signedUp(page, 'setup');
  await sampleBank(page, 'Cardiology');
  await bookBank(page, 'Hepatology', book('liver'));
  await page.goto('/study');
  const summary = page.getByRole('complementary', { name: t('xr.build.summary') });
  await expect(summary.getByRole('status')).toHaveText(
    t('xr.build.available', { n: questionsText(22) }),
  );
  // No bank ticked is all of them; ticking narrows.
  await setChecked(page.getByRole('checkbox', { name: 'Cardiology' }));
  await expect(summary.getByRole('status')).toHaveText(
    t('xr.build.available', { n: questionsText(10) }),
  );
  await setChecked(page.getByRole('checkbox', { name: 'Hepatology' }));
  await expect(summary.getByRole('status')).toHaveText(
    t('xr.build.available', { n: questionsText(22) }),
  );
  // Nothing is flagged yet: the server finds none, and the start is refused.
  await setChecked(page.getByRole('radio', { name: t('xr.build.kind.flagged') }));
  await expect(summary.getByRole('status')).toHaveText(
    t('xr.build.available', { n: questionsText(0) }),
  );
  const culprit = t('xr.build.empty', { name: t('xr.build.culprit.kind') });
  await expect(page.getByText(culprit)).toBeVisible();
  await expect(summary.getByRole('button', { name: /\(0\)$/ })).toBeDisabled();
  // The setup names the choice that emptied it, and takes back that one alone.
  await page.getByRole('button', { name: t('xr.build.empty.clear') }).click();
  await expect(summary.getByRole('status')).toHaveText(
    t('xr.build.available', { n: questionsText(22) }),
  );
  await setChecked(page.getByRole('radio', { name: '10', exact: true }));
  const start = summary.getByRole('button', { name: t('xr.build.start.tutor', { n: 10 }) });
  await start.click();
  await expect(page).toHaveURL(/\/study\/sessions\/[\w-]+$/);
  await expect(position(page, 1, 10)).toBeVisible();
});

test('study setup: an exam states its rules and starts in exam mode (FR-13-002)', async ({
  page,
}) => {
  await signedUp(page, 'setup-exam');
  await sampleBank(page);
  await page.goto('/study');
  await setChecked(page.getByRole('checkbox', { name: 'Medicine' }));
  await setChecked(page.getByRole('radio', { name: t('xr.build.exam') }));
  await setChecked(page.getByRole('radio', { name: t('xr.build.timing.none') }));
  const summary = page.getByRole('complementary', { name: t('xr.build.summary') });
  await expect(summary.getByText(t('xr.build.rules.none'))).toBeVisible();
  await summary.getByRole('button', { name: t('xr.build.start.exam', { n: 10 }) }).click();
  await expect(page).toHaveURL(/\/exam\/sessions\/[\w-]+$/);
  // Marking for review belongs to an exam alone.
  await expect(page.getByRole('button', { name: x('bar.mark') })).toBeVisible();
  if (!onPhone(page))
    await expect(page.getByRole('banner').getByText(x('mode.exam'))).toBeVisible();
});

test('Tutor: choose, send, see the verdict and the book explanation, move on, finish (JY-07)', async ({
  page,
}) => {
  await signedUp(page, 'tutor');
  const bank = await sampleBank(page);
  await openSession(page, 'tutor', await startSession(page, [bank.id], 'tutor', 3));
  await expect(position(page, 1, 3)).toBeVisible();
  // Before an answer is sent nothing tells it: no key, no verdict, no explanation.
  const send = page.getByRole('button', { name: x('action.submit') });
  await expect(send).toBeDisabled();
  await expect(page.getByText(x('answer.correct'))).toHaveCount(0);
  await expect(page.getByRole('region', { name: x('expl.title') })).toHaveCount(0);
  await choose(page, 'A');
  await submitAnswer(page);
  // The right option is marked, whether or not it is the one chosen.
  const right = page.getByText(x('answer.correct'), { exact: true });
  await expect(right.or(page.getByText(x('answer.yoursCorrect'), { exact: true }))).toBeVisible();
  const verdict = page.getByRole('main').getByRole('status');
  await expect(verdict).toContainText(
    new RegExp(`${x('verdict.correct')}|${x('verdict.incorrect')}`),
  );
  // A sent answer is final in Tutor.
  await expect(
    page.getByRole('radio', { name: x('answer.option', { letter: 'A' }) }),
  ).toBeDisabled();
  await next(page);
  await expect(position(page, 2, 3)).toBeVisible();
  await choose(page, 'B');
  await submitAnswer(page);
  await finish(page, 'tutor');
  const rows = page.getByRole('table', { name: t('xr.results.every.caption') }).getByRole('row');
  await expect(rows).toHaveCount(4);
});
