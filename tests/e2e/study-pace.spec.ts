import { expect, test, type Page } from '@playwright/test';
import { msToNext, throttle } from './next-latency.js';
import {
  api,
  approveWithFirstAnswer,
  createBank,
  heldQuestions,
  importPdf,
  question,
  sampleBank,
  signedUp,
} from './support-api.js';
import {
  choose,
  chooseSaved,
  openSession,
  position,
  startSession,
  submitAnswer,
} from './support-study.js';
import { t, x } from './support-text.js';
import { statOf, usePdfFixtures } from './support.js';

// The pace of studying: the next question shows at once on a slow line, the clock reads as a
// clock, the review before finishing tells what is left (M34, UI-18), and a question's picture
// opens at its full size (FR-06-005).

const fixtures = usePdfFixtures();

/** Moves on to question 2 on a slow line, where it was read ahead (M34 U3). */
async function expectNextAtOnce(page: Page, total: number) {
  const ms = await msToNext(page, x('bar.position', { n: 2, total }));
  expect(ms).toBeLessThanOrEqual(200);
}

test('Tutor: the next question shows at once on a slow line (M34 U3)', async ({ page }) => {
  test.setTimeout(60_000);
  await signedUp(page, 'pace-tutor');
  const bank = await sampleBank(page);
  await openSession(page, 'tutor', await startSession(page, [bank.id], 'tutor', 3));
  await throttle(page);
  await choose(page, 'A');
  await submitAnswer(page);
  await expectNextAtOnce(page, 3);
});

test('a timed exam: minutes and seconds left, the next at once, the review tells what is left (UI-18, M34)', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await signedUp(page, 'pace-exam');
  const bank = await sampleBank(page);
  const exam = { scope: { bankIds: [bank.id] }, kind: 'random', size: 2, mode: 'exam' };
  const timed = { ...exam, timing: { kind: 'total', seconds: 600 } };
  const { id } = await api<{ id: string }>(page, 'POST', '/api/study/sessions', timed);
  await openSession(page, 'exam', id);
  await expect(page.getByRole('timer')).toHaveText(/^(10:00|9:\d{2})$/);
  await throttle(page);
  await chooseSaved(page, 'A');
  await page.getByRole('button', { name: x('bar.mark') }).click();
  await expectNextAtOnce(page, 2);
  await expect(position(page, 2, 2)).toBeVisible();

  const review = page.getByRole('dialog', { name: x('review.title') });
  const openReview = async () => {
    await page.getByRole('button', { name: x('bar.more') }).click();
    await page.getByRole('menuitem', { name: new RegExp(`^${x('menu.finish')}`) }).click();
  };
  await openReview();
  await expect(review.getByText(x('review.warnExam', { n: 1 }))).toBeVisible();
  // Nothing is final yet: back to the question, then the exam is submitted.
  await review.getByRole('button', { name: x('review.back', { n: 2 }) }).click();
  await expect(review).toHaveCount(0);
  await openReview();
  await review.getByRole('button', { name: x('review.submit') }).click();
  await expect(review.getByText(x('review.final'))).toBeVisible();
  await review.getByRole('button', { name: x('review.confirmSubmit') }).click();
  await expect(page).toHaveURL(/\/summary$/);
  // An unanswered question counts in the score, not in the accuracy.
  await expect(statOf(page, t('xr.results.score'))).toHaveText(/^(0|50)%/);
  await expect(statOf(page, t('xr.results.accuracy'))).toHaveText(/^(0|100)%/);
});

test('a question’s picture opens large, zooms, fits again and closes (FR-06-005)', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await signedUp(page, 'picture');
  const bank = await createBank(page, 'With pictures');
  await importPdf(page, bank.id, fixtures().media);
  for (const id of await heldQuestions(page, bank.id)) {
    if (/ECG show/.test((await question(page, id)).stem)) await approveWithFirstAnswer(page, id);
  }
  await openSession(page, 'tutor', await startSession(page, [bank.id], 'tutor', 1));
  const open = page.getByRole('button', { name: new RegExp(`^${x('media.open')}`) }).first();
  await open.click();
  const viewer = page.getByRole('dialog');
  const level = viewer.locator('.x-mv-level');
  const picture = viewer.getByRole('img').first();
  await expect
    .poll(() => picture.evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(100);
  await expect(level).toHaveText('100%');
  await viewer.getByRole('button', { name: x('media.zoomIn') }).click();
  await expect(level).toHaveText('150%');
  await page.keyboard.press('0');
  await expect(level).toHaveText('100%');
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(open).toBeFocused();
});
