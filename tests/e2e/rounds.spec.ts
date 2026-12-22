import { expect, test, type Page } from '@playwright/test';
import { api, sampleBank, signedUp } from './support-api.js';
import { otherPerson, shareBanks } from './support-invites.js';
import {
  choose,
  chooseSaved,
  finish,
  next,
  openSession,
  position,
  startSession,
  submitAnswer,
  type Mode,
} from './support-study.js';
import { setChecked, t, x } from './support-text.js';
import { dialogOf } from './support.js';

// Journeys 29 to 31: a round of an owner and an invited learner: the weekly review of the
// questions members flagged, the weekly exam that adds their wrong answers, and the monthly
// assessment; each result is private unless both sides agree (M45, M46, M51, DEC-53, DEC-67).

/** On the round's page: agrees to share flags and to compare, each kept by the server. */
async function agree(page: Page) {
  for (const label of [t('xr.rounds.shareFlags'), t('xr.rounds.compare')]) {
    const saved = page.waitForResponse((r) => /\/me$/.test(r.url()) && r.ok());
    // The switch turns only when the server has kept the choice.
    await page.getByRole('switch', { name: label }).click({ force: true });
    await saved;
    await expect(page.getByRole('switch', { name: label })).toBeChecked();
    await expect(page.getByRole('switch', { name: label })).toBeEnabled();
  }
}

/** Two exam questions, both answered with A, the first marked for review: a shared flag (DEC-67). */
async function flagFirst(page: Page, bankId: string) {
  await openSession(page, 'exam', await startSession(page, [bankId], 'exam', 2));
  const marked = page.waitForResponse((r) => r.url().endsWith('/flag') && r.ok());
  await page.getByRole('button', { name: x('bar.mark') }).click();
  await marked;
  await chooseSaved(page, 'A');
  await next(page);
  await expect(position(page, 2, 2)).toBeVisible();
  await chooseSaved(page, 'A');
  await finish(page, 'exam');
}

/** An owner, an invited learner and their round over one bank, made through the screen. */
async function roundOfTwo(page: Page, other: Awaited<ReturnType<typeof otherPerson>>) {
  await signedUp(page, 'round-owner');
  const bank = await sampleBank(page, 'Shared');
  await shareBanks(page, other, [bank.id]);
  await page.goto('/study/rounds');
  await page.getByRole('button', { name: t('xrg1.rounds.new') }).click();
  const drawer = dialogOf(page, t('xrg1.rounds.new'));
  const create = drawer.getByRole('button', { name: t('rounds.create') });
  await expect(create).toBeDisabled();
  await drawer.getByLabel(t('rounds.name'), { exact: true }).fill('Group A');
  await setChecked(drawer.getByRole('checkbox', { name: 'Shared' }));
  await drawer.getByLabel(t('rounds.monthlySize')).fill('4');
  await drawer.getByLabel(t('rounds.monthlyMinutes')).fill('30');
  await create.click();
  const rows = page.getByRole('list', { name: t('xr.rounds.label') }).getByRole('listitem');
  await expect(rows).toHaveCount(3);
  const { rounds } = await api<{ rounds: { id: string }[] }>(page, 'GET', '/api/study/rounds');
  return { bank, id: rounds[0]?.id ?? '' };
}

/** Takes the round's session of this kind from its page: every question answered with A. */
async function takeRound(page: Page, path: string, mode: Mode) {
  await page.goto(path);
  await page.getByRole('button', { name: t('xr.rounds.start'), exact: true }).click();
  await expect(page).toHaveURL(mode === 'exam' ? /\/exam\/sessions\// : /\/study\/sessions\//);
  await expect(page.getByRole('group', { name: x('answer.legend') })).toBeVisible();
  const place = await page.getByRole('banner').innerText();
  const total = Number(/(\d+)\s*$/m.exec(/\d+\D+(\d+)/.exec(place)?.[0] ?? '')?.[1]);
  expect(total).toBeGreaterThan(0);
  for (let i = 1; i <= total; i++) {
    await expect(position(page, i, total)).toBeVisible();
    if (mode === 'exam') await chooseSaved(page, 'A');
    else {
      await choose(page, 'A');
      await submitAnswer(page);
    }
    if (i < total) await next(page);
  }
  await finish(page, mode);
  return total;
}

test('weekly review: one set from the shared flags; counts show once both agreed (M45, DEC-67)', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const other = await otherPerson(browser, 'round-member');
  const { bank, id } = await roundOfTwo(page, other);
  const path = `/study/rounds/${id}/weekly`;
  // Nobody shares a flag yet: there is nothing to review, and the screen says why.
  await page.goto(path);
  await page.getByRole('button', { name: t('xr.rounds.start'), exact: true }).click();
  await expect(page.getByText(t('xrg1.rounds.empty'))).toBeVisible();
  await flagFirst(page, bank.id);
  await page.goto(path);
  await agree(page);
  await other.page.goto(path);
  await agree(other.page);

  expect(await takeRound(page, path, 'tutor')).toBe(1);
  await page.goto(path);
  await expect(page.getByText(t('rounds.weekly.too_few'))).toBeVisible();
  expect(await takeRound(other.page, path, 'tutor')).toBe(1);
  await page.reload();
  // Counts, never names: two members, one question.
  await expect(page.getByText(t('rounds.weekly.members', { n: 2 }))).toBeVisible();
  const counts = page.getByRole('list', { name: t('rounds.weekly.title') });
  await expect(counts.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByText(other.learner.name)).toHaveCount(0);
  await other.context.close();
});

test('weekly exam: flagged and wrongly answered questions, compared only by consent (DEC-67)', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const other = await otherPerson(browser, 'exam-member');
  const { bank, id } = await roundOfTwo(page, other);
  const path = `/study/rounds/${id}/weekly_exam`;
  await flagFirst(page, bank.id);
  await page.goto(path);
  await agree(page);
  const total = await takeRound(page, path, 'exam');
  // The other member gets the same frozen set, though they flagged nothing.
  await other.page.goto(path);
  await expect(other.page.getByText(t('xr.rounds.compareOff'))).toBeVisible();
  expect(await takeRound(other.page, path, 'exam')).toBe(total);
  await page.goto(path);
  await expect(page.getByText(t('xr.rounds.mine'))).toBeVisible();
  const mine = page.getByRole('list', { name: t('xrg1.rounds.weeklyExam') });
  await expect(mine.getByRole('listitem')).toHaveCount(1);
  // Only one side agreed: nothing of the other is shown.
  const otherLine = t('rounds.compare.other', { correct: '#', total: '#' }).split('#')[0] ?? '';
  await expect(page.getByText(otherLine, { exact: false })).toHaveCount(0);
  await other.page.goto(path);
  await agree(other.page);
  await page.reload();
  await expect(page.getByText(otherLine, { exact: false })).toBeVisible();
  await other.context.close();
});

test('monthly assessment: a timed exam of its own size, its result private (M46)', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const other = await otherPerson(browser, 'month-member');
  const { id } = await roundOfTwo(page, other);
  const path = `/study/rounds/${id}/monthly`;
  await page.goto(path);
  await expect(page.getByText(t('rounds.monthly.none'))).toBeVisible();
  expect(await takeRound(page, path, 'exam')).toBe(4);
  await page.goto(path);
  await expect(page.getByText(t('xr.rounds.mine'))).toBeVisible();
  const months = page.getByRole('list', { name: t('xr.rounds.monthly') });
  await expect(months.getByRole('listitem')).toHaveCount(1);
  // The other member sees the round, open for them, and nothing of the owner's result.
  await other.page.goto(path);
  await expect(other.page.getByText(t('rounds.monthly.none'))).toBeVisible();
  await expect(other.page.getByRole('button', { name: t('rounds.end') })).toHaveCount(0);

  // Its owner ends it for everyone.
  await page.getByRole('button', { name: t('rounds.end') }).click();
  const dialog = dialogOf(page, t('rounds.end'));
  await dialog.getByRole('button', { name: t('rounds.end.confirm') }).click();
  await expect(page.getByText(t('xr.rounds.none'), { exact: true })).toBeVisible();
  await other.page.goto('/study/rounds');
  await expect(other.page.getByText(t('xr.rounds.none'), { exact: true })).toBeVisible();
  await other.context.close();
});
